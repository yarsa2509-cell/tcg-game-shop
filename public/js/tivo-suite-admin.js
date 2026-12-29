(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('admin')) return;

  let memPin = '', stateData = null;
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input?.url || '');
    try {
      const h = init?.headers;
      if (h) {
        const hp = typeof h.get === 'function' ? h.get('x-admin-pin') : (h['x-admin-pin'] || h['X-Admin-Pin']);
        if (hp && !memPin) memPin = String(hp);
      }
    } catch (_) {}
    const res = await origFetch(input, init);
    if (u.includes('/api/admin/login') && res.ok) {
      try {
        const j = await res.clone().json();
        if (j?.ok && init?.body) {
          const p = JSON.parse(String(init.body));
          if (p.pin) { memPin = String(p.pin); setTimeout(() => { mountAdminSuite(); loadAdminSuite(); }, 150); }
        }
      } catch (_) {}
    }
    return res;
  };
  document.addEventListener('submit', (e) => {
    const pi = e.target?.querySelector?.('#admPinInput, #adminPinInput, input[type="password"]');
    if (pi && pi.value) memPin = String(pi.value).trim();
  }, true);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': memPin });
  const toast = (m, ok = true) => {
    document.querySelector('.ts-toast')?.remove();
    const d = document.createElement('div'); d.className = `ts-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="ts-toast-dot"></span><span>${esc(m)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3400);
  };

  const PANELS = [
    { id: 'suite-finance',  label: 'ငွေစနစ် (Auto/Manual)',    after: 'banks' },
    { id: 'suite-bluemark', label: 'Blue Mark (Face & ID)',      after: 'studio-accounts' },
    { id: 'suite-reports',  label: 'တိုင်ကြားမှု & အယူခံ',       after: 'support' },
    { id: 'suite-devices',  label: 'ဖုန်း/စက် လုံခြုံရေး (2-Dev)', after: 'users' },
    { id: 'suite-geo',      label: 'နိုင်ငံဘန်း & စနစ်ထိန်းချုပ်',  after: 'backup' },
  ];

  const getMainHost = () => document.getElementById('panel-overview')?.parentElement || document.querySelector('.admin-content, .adm-content, main') || document.body;

  function activatePanel(pid) {
    const host = getMainHost();
    const target = document.getElementById(`panel-${pid}`);
    document.querySelectorAll('.adm-nav-btn, .ts-adm-btn, [data-panel]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-panel') === pid));
    Array.from(host.children).forEach((el) => {
      if (!el.id?.startsWith('panel-') && !el.matches('section, .adm-panel, .admin-panel')) return;
      if (el === target) { el.classList.add('active'); el.style.setProperty('display', 'block', 'important'); }
      else { el.classList.remove('active'); el.style.setProperty('display', 'none', 'important'); }
    });
    if (pid.startsWith('suite-')) loadAdminSuite();
  }

  function mountAdminSuite() {
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    const host = getMainHost();
    if (!sidebar || !host) return;

    PANELS.forEach((p) => {
      if (!sidebar.querySelector(`[data-panel="${p.id}"]`)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'adm-nav-btn ts-adm-btn';
        btn.setAttribute('data-panel', p.id);
        btn.innerHTML = `<span class="ts-adm-left"><span>${p.label}</span></span><span id="tsbd-${p.id}" class="ts-pill ts-pill-red" style="display:none;">0</span>`;
        btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); activatePanel(p.id); };
        const anchor = sidebar.querySelector(`button[data-panel="${p.after}"]`);
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
        else sidebar.appendChild(btn);
      }
      if (!document.getElementById(`panel-${p.id}`)) {
        const sec = document.createElement('section');
        sec.id = `panel-${p.id}`;
        sec.style.setProperty('display', 'none', 'important');
        sec.innerHTML = `<div class="ts-card"><strong>${esc(p.label)}</strong> — Loading...</div>`;
        host.appendChild(sec);
      }
    });

    sidebar.querySelectorAll('button[data-panel]:not(.ts-adm-btn)').forEach((b) => {
      if (b.dataset.tsBound) return;
      b.dataset.tsBound = '1';
      b.addEventListener('click', () => setTimeout(() => {
        PANELS.forEach((p) => { const s = document.getElementById(`panel-${p.id}`); if (s) s.style.setProperty('display', 'none', 'important'); });
        document.querySelectorAll('.ts-adm-btn').forEach((x) => x.classList.remove('active'));
      }, 15));
    });

    if (typeof io === 'function' && !window._tsAdmSock) {
      window._tsAdmSock = true;
      try {
        const s = io();
        s.on('suite:admin-alert', (al) => {
          if (!memPin || !al) return;
          toast(al.title || 'New Alert', al.severity !== 'danger');
          loadAdminSuite();
        });
      } catch (_) {}
    }
  }

  async function loadAdminSuite() {
    if (!memPin) return;
    try {
      const r = await origFetch('/api/suite/admin/state', { headers: hdr(), cache: 'no-store' });
      const d = await r.json();
      if (!r.ok || !d.ok) return;
      stateData = d;
      const sm = d.summary || {};
      const sb = (id, n) => { const el = document.getElementById(`tsbd-${id}`); if (el) { el.textContent = String(n || 0); el.style.display = n > 0 ? 'inline-flex' : 'none'; } };
      sb('suite-finance', (sm.pendingGiftSlips || 0) + (sm.pendingExchanges || 0) + (sm.pendingWithdrawals || 0));
      sb('suite-bluemark', sm.pendingBlueMarks);
      sb('suite-reports', (sm.openReports || 0) + (sm.pendingAppeals || 0));
      sb('suite-devices', sm.multiDeviceCount);
      renderPanels();
    } catch (_) {}
  }

  function renderPanels() {
    if (!stateData) return;
    const st = stateData.state, s = st.settings || {};

    // 1. FINANCE CONTROL (AUTO & MANUAL MODES + GIFT SLIPS + EXCHANGES + WITHDRAWALS + GIFT CATALOG)
    const pFin = document.getElementById('panel-suite-finance');
    if (pFin) {
      pFin.innerHTML = `<div class="ts-card" style="border-color:rgba(56,189,248,0.4);">
        <strong style="font-size:15px;display:block;margin-bottom:8px;">ငွေစနစ် ထိန်းချုပ်မှု — Auto နှင့် Manual ၂ မျိုးလုံး ရွေးချယ်နိုင်သည်</strong>
        <div class="ts-perm-grid">
          <label class="ts-perm-row"><span>လက်ဆောင် ဘဏ်စလစ် Auto-Approve</span><input type="checkbox" id="fAutoG" ${s.autoApproveGiftBankSlip ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Gift → SHOP Wallet လဲလှယ်မှု Auto-Approve</span><input type="checkbox" id="fAutoE" ${s.autoApproveGiftExchange ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>ဘဏ်ငွေထုတ် Auto-Approve</span><input type="checkbox" id="fAutoW" ${s.autoApproveBankWithdraw ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Shop ငွေဖြည့် Auto-Approve</span><input type="checkbox" id="fAutoT" ${s.autoApproveShopTopup ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        </div>
        <div class="ts-grid-2" style="margin-top:10px;">
          <div><label class="ts-lbl">Gift → Wallet နှုန်း (%)</label><input id="fRate" type="number" class="ts-input" value="${s.giftExchangeRatePercent}"/></div>
          <div><label class="ts-lbl">Gift အနည်းဆုံး (MMK)</label><input id="fExMin" type="number" class="ts-input" value="${s.giftExchangeMinMmk}"/></div>
          <div><label class="ts-lbl">ဘဏ်ထုတ် အနည်းဆုံး (MMK)</label><input id="fWdMin" type="number" class="ts-input" value="${s.withdrawMinMmk}"/></div>
          <div><label class="ts-lbl">ဘဏ်ထုတ် ဝန်ဆောင်ခ (%)</label><input id="fWdFee" type="number" class="ts-input" value="${s.withdrawFeePercent}"/></div>
        </div>
        <button type="button" id="fSaveBtn" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:10px;">ငွေစနစ် Settings သိမ်းမည်</button>
      </div>
      <div class="ts-card"><strong>၁. လက်ဆောင် ဘဏ်စလစ်များ (${st.giftOrders.length})</strong>
        ${st.giftOrders.slice(0, 20).map((o) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;">
          <strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • ${esc(o.paymentMethod.toUpperCase())} ${o.txId ? `• TX: ${esc(o.txId)}` : ''} ${o.slipUrl ? `<a href="${esc(o.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''} • <span style="color:#38BDF8;">${esc(o.status)}</span>
          ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-go" data-id="${esc(o.id)}" data-ok="1">Approve</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-go" data-id="${esc(o.id)}" data-ok="0">Reject</button></div>` : ''}
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="ts-card"><strong>၂. Studio Gift → TIVO SHOP Wallet လဲလှယ်မှု (${st.exchanges.length})</strong>
        ${st.exchanges.slice(0, 20).map((e) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;">
          <strong>${esc(e.channelName)} → ${esc(e.shopUserId)}</strong> • ${Number(e.netMmk).toLocaleString()} MMK (${esc(e.status)})
          ${e.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-ex" data-id="${esc(e.id)}" data-ok="1">Approve</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-ex" data-id="${esc(e.id)}" data-ok="0">Reject</button></div>` : ''}
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="ts-card"><strong>၃. ဘဏ်ငွေထုတ်လွှာများ (${st.withdrawals.length})</strong>
        ${st.withdrawals.slice(0, 20).map((w) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;">
          <strong>${esc(w.userName)} — <span style="color:#FDE047;">${Number(w.netMmk).toLocaleString()} MMK</span></strong> (${esc(w.bankName)} • ${esc(w.accountName)} • ${esc(w.accountNumber)}) • <strong>${esc(w.status)}</strong>
          ${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-wd" data-id="${esc(w.id)}" data-ok="1">ဘဏ်လွှဲပြီး (PAID)</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-wd" data-id="${esc(w.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">မရှိသေးပါ။</div>'}
      </div>`;
      pFin.querySelector('#fSaveBtn').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({
          autoApproveGiftBankSlip: pFin.querySelector('#fAutoG').checked,
          autoApproveGiftExchange: pFin.querySelector('#fAutoE').checked,
          autoApproveBankWithdraw: pFin.querySelector('#fAutoW').checked,
          autoApproveShopTopup: pFin.querySelector('#fAutoT').checked,
          giftExchangeRatePercent: Number(pFin.querySelector('#fRate').value || 90),
          giftExchangeMinMmk: Number(pFin.querySelector('#fExMin').value || 1000),
          withdrawMinMmk: Number(pFin.querySelector('#fWdMin').value || 10000),
          withdrawFeePercent: Number(pFin.querySelector('#fWdFee').value || 5),
        }) });
        toast('ငွေစနစ် Settings သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      pFin.querySelectorAll('.f-go').forEach((b) => { b.onclick = async () => { await origFetch(`/api/suite/admin/finance/gift-order/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
      pFin.querySelectorAll('.f-ex').forEach((b) => { b.onclick = async () => { await origFetch(`/api/suite/admin/finance/exchange/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
      pFin.querySelectorAll('.f-wd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/suite/admin/finance/withdraw/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
    }

    // 2. BLUE MARK (SEARCH ANY TV-ID / ST-ID + DIRECT GRANT 1-3 MONTHS + REVIEW 3-STEP FACE SCAN APPS)
    const pBm = document.getElementById('panel-suite-bluemark');
    if (pBm) {
      pBm.innerHTML = `<div class="ts-card" style="border-color:rgba(56,189,248,0.4);">
        <strong style="font-size:15px;display:block;margin-bottom:8px;">User (TV-ID) နှင့် Studio (ST-ID) ရှာဖွေ၍ Blue Mark တိုက်ရိုက်ပေး / ဖြုတ်ရန်</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input id="bmSearchQ" class="ts-input" style="flex:1;min-width:170px;" placeholder="TV-ID, ST-ID, အမည် သို့မဟုတ် Gmail ရှာပါ..."/>
          <select id="bmDirectMo" class="ts-select" style="width:110px;"><option value="1">၁ လ</option><option value="2">၂ လ</option><option value="3">၃ လ</option></select>
          <button type="button" id="bmSearchBtn" class="ts-btn ts-btn-primary ts-btn-sm">ရှာမည်</button>
        </div>
        <div id="bmSearchOut" style="margin-top:8px;"></div>
      </div>
      <div class="ts-card"><strong>Blue Mark ၃ ဆင့် လျှောက်လွှာများ (${st.blueMarkApps.length})</strong>
        ${st.blueMarkApps.map((a) => `<div style="padding:11px;margin-top:8px;border-radius:12px;background:#070C17;display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;">
          ${a.facePhotoUrl ? `<a href="${esc(a.facePhotoUrl)}" target="_blank"><img src="${esc(a.facePhotoUrl)}" style="width:78px;height:78px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/></a>` : ''}
          <div style="flex:1;min-width:210px;font-size:12px;">
            <div><strong>${esc(a.fullName)} (${esc(a.actorId)})</strong> <span class="ts-pill">${esc(a.actorType.toUpperCase())}</span> <span class="ts-pill ts-pill-gold">${a.isFreeTrial ? '1-Month Free' : `${a.planMonths} Months (${Number(a.amountMmk).toLocaleString()} K)`}</span></div>
            <div style="color:#CBD5E1;margin:4px 0;">အသက်: ${esc(a.age)} • ဖုန်း: ${esc(a.phone)} • Gmail: ${esc(a.gmail)}</div>
            <div style="color:#6EE7B7;">Live Face Scan: <strong>${a.faceLivenessScore}%</strong> • Sharpness: <strong>${a.faceSharpnessScore}%</strong> • Status: <strong>${esc(a.status)}</strong></div>
            ${a.txId ? `<div style="color:#FDE047;">Slip: ${esc(a.bankName)} • TX: ${esc(a.txId)} ${a.slipUrl ? `<a href="${esc(a.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
            ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:7px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm bm-dec" data-id="${esc(a.id)}" data-ok="1" data-mo="${a.planMonths}">အတည်ပြု (${a.planMonths} လ)</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm bm-dec" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}
          </div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">လျှောက်လွှာ မရှိသေးပါ။</div>'}
      </div>`;
      const runSearch = async () => {
        const q = pBm.querySelector('#bmSearchQ').value.trim();
        const res = await (await origFetch(`/api/suite/admin/accounts/search?q=${encodeURIComponent(q)}`, { headers: hdr() })).json();
        const out = pBm.querySelector('#bmSearchOut');
        const list = res?.results || [];
        out.innerHTML = list.map((u) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;margin-top:5px;border-radius:9px;background:#070C17;font-size:12px;">
          <div><strong>${esc(u.name)}</strong> (${esc(u.id)}) <span class="ts-pill">${esc(u.type.toUpperCase())}</span> ${u.verified ? '<span class="ts-pill ts-pill-green">BLUE MARK ACTIVE</span>' : ''}</div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="ts-btn ts-btn-success ts-btn-sm bm-dir" data-id="${esc(u.id)}" data-g="1">ပေးမည်</button>
            <button type="button" class="ts-btn ts-btn-danger ts-btn-sm bm-dir" data-id="${esc(u.id)}" data-g="0">ဖြုတ်မည်</button>
          </div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">အကောင့် မတွေ့ပါ။</div>';
        out.querySelectorAll('.bm-dir').forEach((b) => {
          b.onclick = async () => {
            const mo = Number(pBm.querySelector('#bmDirectMo').value || 1);
            await origFetch('/api/suite/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: b.dataset.id, grant: b.dataset.g === '1', months: mo }) });
            toast(b.dataset.g === '1' ? `Blue Mark (${mo} လ) ပေးပြီးပါပြီ` : 'Blue Mark ဖြုတ်ပြီးပါပြီ');
            runSearch(); loadAdminSuite();
          };
        });
      };
      pBm.querySelector('#bmSearchBtn').onclick = runSearch;
      pBm.querySelectorAll('.bm-dec').forEach((b) => {
        b.onclick = async () => {
          await origFetch(`/api/suite/admin/bluemark/decision/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1', months: Number(b.dataset.mo || 1) }) });
          toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 3. REPORTS & APPEALS
    const pRep = document.getElementById('panel-suite-reports');
    if (pRep) {
      pRep.innerHTML = `<div class="ts-card"><strong>တိုင်ကြားမှုများ (${st.reports.length})</strong>
        ${st.reports.map((r) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C17;font-size:12px;">
          <strong>[${esc(r.category)}]</strong> ${esc(r.reporterName)} → <strong style="color:#FCA5A5;">${esc(r.targetName)} (${esc(r.targetId)})</strong> • <span style="color:#38BDF8;">${esc(r.status)}</span>
          <div style="color:#FDE047;margin-top:3px;">"${esc(r.reason)}"</div>
          ${r.status === 'OPEN' ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
            <select class="ts-select r-hrs" data-id="${esc(r.id)}" style="width:auto;padding:5px 8px;"><option value="24">24 နာရီ</option><option value="72">3 ရက်</option><option value="168">7 ရက်</option><option value="720">30 ရက်</option></select>
            <button type="button" class="ts-btn ts-btn-gold ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button>
            <button type="button" class="ts-btn ts-btn-danger ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="perm_ban">အပြီး Ban</button>
            <button type="button" class="ts-btn ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="dismiss">ပိတ်မည်</button>
          </div>` : `<div style="color:#94A3B8;margin-top:3px;">အရေးယူမှု: ${esc(r.adminAction)}</div>`}
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">တိုင်ကြားမှု မရှိသေးပါ။</div>'}
      </div>
      <div class="ts-card"><strong>အကောင့်ပိတ် အယူခံလွှာများ (${st.appeals.length})</strong>
        ${st.appeals.map((a) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C17;font-size:12px;">
          <strong>${esc(a.actorName)} (${esc(a.actorId)})</strong> • ${esc(a.status)}
          <div style="color:#CBD5E1;margin-top:3px;">${esc(a.message)}</div>
          ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm a-dec" data-id="${esc(a.id)}" data-ok="1">ပြန်ဖွင့် (Unban)</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm a-dec" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">အယူခံလွှာ မရှိသေးပါ။</div>'}
      </div>`;
      pRep.querySelectorAll('.r-act').forEach((b) => {
        b.onclick = async () => {
          const hrs = Number(pRep.querySelector(`.r-hrs[data-id="${b.dataset.id}"]`)?.value || 24);
          await origFetch(`/api/suite/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, hours: hrs }) });
          toast('အရေးယူပြီးပါပြီ (TIVO SHOP တွင် ချက်ချင်းပေါ်ပါမည်)'); loadAdminSuite();
        };
      });
      pRep.querySelectorAll('.a-dec').forEach((b) => {
        b.onclick = async () => {
          await origFetch(`/api/suite/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) });
          toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 4. REAL DEVICE TRACKING & 2-DEVICE SECURITY PROTECTION
    const pDev = document.getElementById('panel-suite-devices');
    if (pDev) {
      const mList = stateData.multiDeviceAccounts || [];
      const flat = stateData.devicesFlat || [];
      pDev.innerHTML = `<div class="ts-card" style="border-color:rgba(239,68,68,0.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:15px;">ဖုန်း ၂ လုံးဝင်ရောက်မှု လုံခြုံရေးသတိပေးချက် (${mList.length} အကောင့်)</strong>
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer;"><input type="checkbox" id="dStrict2" ${s.strictTwoDeviceSecurity ? 'checked' : ''} style="width:17px;height:17px;"/> ဖုန်း ၂ လုံး တင်းကြပ်စစ်မည်</label>
        </div>
        <button type="button" id="dSaveSec" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:8px;">လုံခြုံရေး Setting သိမ်း</button>
        ${mList.length ? mList.map((m) => `<div style="padding:8px;margin-top:8px;border-radius:10px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.4);font-size:12px;">
          <strong style="color:#FCA5A5;">${esc(m.actorId)} — စက် ${m.active.length} လုံး တစ်ပြိုင်တည်း ဝင်နေသည်</strong>
          ${m.active.map((dv) => `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:5px;"><span>${esc(dv.model)} (${esc(dv.os)} • ${esc(dv.browser)} • ${esc(dv.country)})</span><button type="button" class="ts-btn ts-btn-danger ts-btn-sm d-blk" data-a="${esc(dv.actorId)}" data-d="${esc(dv.deviceId)}" data-b="1">ထွက်ခိုင်း/Block</button></div>`).join('')}
        </div>`).join('') : '<div style="color:#6EE7B7;font-size:12px;margin-top:8px;">လက်ရှိ ဖုန်း ၂ လုံးဝင်နေသော အကောင့် မရှိပါ။</div>'}
      </div>
      <div class="ts-card"><strong>User နှင့် Studio ဝင်ထားသော ဖုန်းအမျိုးအစား စာရင်း (${flat.length})</strong>
        <div style="max-height:360px;overflow-y:auto;margin-top:8px;">
          ${flat.map((dv) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;margin-bottom:5px;border-radius:9px;background:#070C17;font-size:12px;">
            <div>
              <strong>${esc(dv.actorName)} (${esc(dv.actorId)})</strong> <span class="ts-pill">${esc(dv.actorType.toUpperCase())}</span>
              <div style="color:#CBD5E1;margin-top:2px;">ဖုန်း/စက်: <strong>${esc(dv.model)}</strong> • ${esc(dv.os)} • ${esc(dv.browser)} • နိုင်ငံ: ${esc(dv.country)}</div>
            </div>
            <button type="button" class="ts-btn ts-btn-sm ${dv.blocked ? 'ts-btn-success' : 'ts-btn-danger'} d-blk" data-a="${esc(dv.actorId)}" data-d="${esc(dv.deviceId)}" data-b="${dv.blocked ? '0' : '1'}">${dv.blocked ? 'Unblock' : 'Block Device'}</button>
          </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မှတ်တမ်း မရှိသေးပါ။</div>'}
        </div>
      </div>`;
      pDev.querySelector('#dSaveSec').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ strictTwoDeviceSecurity: pDev.querySelector('#dStrict2').checked }) });
        toast('လုံခြုံရေး Setting သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      pDev.querySelectorAll('.d-blk').forEach((b) => {
        b.onclick = async () => {
          await origFetch('/api/suite/admin/devices/block', { method: 'POST', headers: hdr(), body: JSON.stringify({ actorId: b.dataset.a, deviceId: b.dataset.d, blocked: b.dataset.b === '1' }) });
          toast('စက်အခြေအနေ ပြောင်းလဲပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 5. REAL COUNTRY GEO-BLOCKING & PLATFORM FEATURE CONTROLS
    const pGeo = document.getElementById('panel-suite-geo');
    if (pGeo) {
      pGeo.innerHTML = `<div class="ts-card" style="border-color:rgba(239,68,68,0.4);">
        <strong style="font-size:15px;display:block;margin-bottom:6px;">နိုင်ငံအလိုက် ပိတ်ပင်ခြင်း (Real IP Geo-Blocking — HTTP 451)</strong>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:8px 0;cursor:pointer;"><input type="checkbox" id="gEn" ${s.geoBlockEnabled ? 'checked' : ''} style="width:18px;height:18px;"/> နိုင်ငံအလိုက် ပိတ်ပင်မှုစနစ် ဖွင့်မည် (Shop + Studio)</label>
        <label class="ts-lbl">ပိတ်ပင်မည့် နိုင်ငံကုဒ်များ (ISO-2 ဥပမာ: CN, RU, KP, US — ကော်မာခံ၍ ရေးပါ)</label>
        <input id="gCodes" class="ts-input" value="${esc((s.blockedCountries || []).join(', '))}" placeholder="CN, KP, RU"/>
      </div>
      <div class="ts-card">
        <strong style="font-size:15px;display:block;margin-bottom:8px;">စနစ် ခွင့်ပြုချက်များ (Shop &amp; Studio)</strong>
        <div class="ts-perm-grid">
          <label class="ts-perm-row"><span>TIVO SHOP ချိတ်မှ Studio Live မြင်ခွင့်ပြုမည်</span><input type="checkbox" id="cLink" ${s.requireLinkedShopForLive ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>TIVO STUDIO Live ထုတ်လွှင့်ခွင့် ဖွင့်မည်</span><input type="checkbox" id="cLive" ${s.allowLiveStreaming ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>စိန် / UC လက်ဆောင်စနစ် ဖွင့်မည်</span><input type="checkbox" id="cDia" ${s.allowDiamondUcGifts ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Live လက်ဆောင် AI Voice အသံဖတ်ပြစနစ်</span><input type="checkbox" id="cTts" ${s.allowGiftTtsVoice ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>YouTube ပုံစံ Highlight/Video တင်ခွင့်</span><input type="checkbox" id="cVid" ${s.allowVideoUploads ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Blue Mark ၁ လ အခမဲ့ အစမ်းသုံး ဖွင့်မည်</span><input type="checkbox" id="cBmF" ${s.blueMarkFreeTrialEnabled ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        </div>
        <button type="button" id="gSaveAll" class="ts-btn ts-btn-primary" style="margin-top:12px;">နိုင်ငံဘန်းနှင့် စနစ် Settings သိမ်းမည်</button>
      </div>`;
      pGeo.querySelector('#gSaveAll').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({
          geoBlockEnabled: pGeo.querySelector('#gEn').checked,
          blockedCountries: pGeo.querySelector('#gCodes').value,
          requireLinkedShopForLive: pGeo.querySelector('#cLink').checked,
          allowLiveStreaming: pGeo.querySelector('#cLive').checked,
          allowDiamondUcGifts: pGeo.querySelector('#cDia').checked,
          allowGiftTtsVoice: pGeo.querySelector('#cTts').checked,
          allowVideoUploads: pGeo.querySelector('#cVid').checked,
          blueMarkFreeTrialEnabled: pGeo.querySelector('#cBmF').checked,
        }) });
        toast('နိုင်ငံဘန်းနှင့် စနစ် Settings သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
    }
  }

  setTimeout(() => { mountAdminSuite(); if (memPin) loadAdminSuite(); }, 400);
})();
