(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('admin')) return;

  let memPin = '', stateData = null;
  function getAdminPin() {
    if (memPin) return memPin;
    for (const k of ['tivo_admin_pin', 'admin_pin', 'tcg_admin_pin', 'adm_pin']) {
      const v = sessionStorage.getItem(k) || localStorage.getItem(k);
      if (v && v.trim().length >= 4) { memPin = v.trim(); return memPin; }
    }
    const pi = document.querySelector('#admPinInput, #adminPinInput');
    if (pi && pi.value && pi.value.trim().length >= 4) { memPin = pi.value.trim(); return memPin; }
    return '';
  }
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input?.url || '');
    try {
      const h = init?.headers;
      if (h) {
        const hp = typeof h.get === 'function' ? (h.get('x-admin-pin') || h.get('X-Admin-Pin')) : (h['x-admin-pin'] || h['X-Admin-Pin']);
        if (hp && String(hp).trim().length >= 4 && !memPin) {
          memPin = String(hp).trim();
          setTimeout(loadAdminSuite, 150);
        }
      }
    } catch (_) {}
    const res = await origFetch(input, init);
    if (u.includes('/api/admin/login') && res.ok) {
      try {
        const j = await res.clone().json();
        if (j?.ok && init?.body) {
          const p = JSON.parse(String(init.body));
          if (p.pin) { memPin = String(p.pin).trim(); setTimeout(loadAdminSuite, 200); }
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
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': getAdminPin() });
  const toast = (m, ok = true) => {
    document.querySelector('.ts-toast')?.remove();
    const d = document.createElement('div'); d.className = `ts-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="ts-toast-dot"></span><span>${esc(m)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3400);
  };

  function ensureInPlaceSlot(panelId, slotId) {
    const panel = document.getElementById(panelId);
    if (!panel) return null;
    let slot = document.getElementById(slotId);
    if (!slot) {
      slot = document.createElement('div');
      slot.id = slotId;
      slot.className = 'ts-adm-section';
      panel.prepend(slot);
    }
    return slot;
  }

  function cleanExistingAdminLabels() {
    // Remove any leftover extra sidebar buttons if cached
    document.querySelectorAll('.ts-adm-btn, [data-panel^="suite-"]').forEach((el) => el.remove());
    // Rename 'backup' sidebar button cleanly & hide obsolete Auto-Update cards inside #panel-backup
    const bakBtn = document.querySelector('button[data-panel="backup"]');
    if (bakBtn) {
      bakBtn.innerHTML = bakBtn.innerHTML.replace(/အပ်ဒိတ်နှင့်\s*Backup/gi, 'စနစ်၊ နိုင်ငံဘန်းနှင့် Backup');
    }
    const pBak = document.getElementById('panel-backup');
    if (pBak) {
      ['updForceChk', 'sUpdForceChk', 'sUpdVersion', 'sUpdTitle', 'updVersion', 'appUpdVersion'].forEach((id) => {
        const el = document.getElementById(id);
        const box = el?.closest('.adm-card, .card, .panel-card, form, section');
        if (box && box !== pBak && !/TIVO AI|Database Backup|JSON/i.test(box.textContent || '')) {
          box.style.setProperty('display', 'none', 'important');
        }
      });
    }
  }

  async function loadAdminSuite() {
    cleanExistingAdminLabels();
    if (!getAdminPin()) return;
    try {
      const r = await origFetch('/api/suite/admin/state', { headers: hdr(), cache: 'no-store' });
      const d = await r.json();
      if (!r.ok || !d.ok) return;
      stateData = d;
      renderInPlaceUpgrades();
    } catch (_) {}
  }

  function renderInPlaceUpgrades() {
    if (!stateData) return;
    const st = stateData.state, s = st.settings || {}, sm = stateData.summary || {};

    
    // 0. IN #panel-overview -> 1-Tap Master Quick-Access Bar (Update, Notif, Blue Mark, Money, 2-Device!)
    const slotOv = ensureInPlaceSlot('panel-overview', 'tsSlotOverview');
    if (slotOv) {
      const jump = (pid) => document.querySelector(`button[data-panel="${pid}"]`)?.click();
      slotOv.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">TIVO Master Control (v45.5.0) — တိုက်ရိုက်ထိန်းချုပ်ရန်</strong>
        <span class="ts-pill ts-pill-green">Auto-Update: OFF</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="tsQUpd" class="ts-btn ts-btn-primary ts-btn-sm">အပ်ဒိတ် ထုတ်ပြန်ရန်</button>
        <button type="button" id="tsQNtf" class="ts-btn ts-btn-success ts-btn-sm">နိုတီပို့ရန် (Shop + Studio)</button>
        <button type="button" id="tsQBm" class="ts-btn ts-btn-gold ts-btn-sm">Blue Mark (${sm.pendingBlueMarks || 0})</button>
        <button type="button" id="tsQFin" class="ts-btn ts-btn-sm">ငွေစနစ် (${(sm.pendingGiftSlips || 0) + (sm.pendingExchanges || 0) + (sm.pendingWithdrawals || 0)})</button>
        <button type="button" id="tsQDev" class="ts-btn ts-btn-danger ts-btn-sm">ဖုန်း ၂ လုံးလုံခြုံရေး (${sm.multiDeviceCount || 0})</button>
      </div>`;
      slotOv.querySelector('#tsQUpd').onclick = () => jump('backup');
      slotOv.querySelector('#tsQNtf').onclick = () => jump('support');
      slotOv.querySelector('#tsQBm').onclick = () => jump('studio-accounts');
      slotOv.querySelector('#tsQFin').onclick = () => jump('orders');
      slotOv.querySelector('#tsQDev').onclick = () => jump('users');
    }

    // 1. IN #panel-orders -> Auto/Manual Money Switches + Gift Slips + Creator Gift Exchanges + Bank Withdrawals
    const slotOrd = ensureInPlaceSlot('panel-orders', 'tsSlotOrders');
    if (slotOrd) {
      slotOrd.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">ငွေစနစ် ထိန်းချုပ်မှု (Auto / Manual) — လက်ဆောင်စလစ်၊ လဲလှယ်မှုနှင့် ဘဏ်ငွေထုတ်</strong>
        <span class="ts-pill ts-pill-gold">Pending: ${(sm.pendingGiftSlips || 0) + (sm.pendingExchanges || 0) + (sm.pendingWithdrawals || 0)}</span>
      </div>
      <div class="ts-perm-grid">
        <label class="ts-perm-row"><span>လက်ဆောင် ဘဏ်စလစ် Auto-Approve</span><input type="checkbox" id="fAutoG" ${s.autoApproveGiftBankSlip ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>Gift → SHOP Wallet Auto-Approve</span><input type="checkbox" id="fAutoE" ${s.autoApproveGiftExchange ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>ဘဏ်ငွေထုတ် Auto-Approve</span><input type="checkbox" id="fAutoW" ${s.autoApproveBankWithdraw ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>Shop ငွေဖြည့် Auto-Approve</span><input type="checkbox" id="fAutoT" ${s.autoApproveShopTopup ? 'checked' : ''} style="width:18px;height:18px;"/></label>
      </div>
      <div class="ts-grid-2" style="margin-top:8px;">
        <div><label class="ts-lbl">Gift → Wallet (%)</label><input id="fRate" type="number" class="ts-input" value="${s.giftExchangeRatePercent}"/></div>
        <div><label class="ts-lbl">Gift Min (MMK)</label><input id="fExMin" type="number" class="ts-input" value="${s.giftExchangeMinMmk}"/></div>
        <div><label class="ts-lbl">ဘဏ်ထုတ် Min (MMK)</label><input id="fWdMin" type="number" class="ts-input" value="${s.withdrawMinMmk}"/></div>
        <div><label class="ts-lbl">ဝန်ဆောင်ခ (%)</label><input id="fWdFee" type="number" class="ts-input" value="${s.withdrawFeePercent}"/></div>
      </div>
      <button type="button" id="fSaveBtn" class="ts-btn ts-btn-primary ts-btn-sm" style="margin:9px 0 12px;">ငွေစနစ် Settings သိမ်းမည်</button>

      <div class="ts-grid-2">
        <div class="ts-card" style="margin:0;">
          <strong style="font-size:13px;">လက်ဆောင် ဘဏ်စလစ် (${st.giftOrders.length})</strong>
          ${st.giftOrders.slice(0, 10).map((o) => `<div style="padding:7px;margin-top:5px;border-radius:8px;background:#070C17;font-size:11.5px;">
            <strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • ${esc(o.status)}
            ${o.txId ? `<div style="color:#94A3B8;">${esc(o.bankName)} • TX: ${esc(o.txId)} ${o.slipUrl ? `<a href="${esc(o.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
            ${o.status === 'PENDING' ? `<div style="display:flex;gap:5px;margin-top:4px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-go" data-id="${esc(o.id)}" data-ok="1">Approve</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-go" data-id="${esc(o.id)}" data-ok="0">Reject</button></div>` : ''}
          </div>`).join('') || '<div style="color:#94A3B8;font-size:11.5px;margin-top:4px;">မရှိသေးပါ</div>'}
        </div>
        <div class="ts-card" style="margin:0;">
          <strong style="font-size:13px;">Gift လဲလှယ် &amp; ဘဏ်ငွေထုတ် (${st.exchanges.length + st.withdrawals.length})</strong>
          ${st.exchanges.slice(0, 6).map((e) => `<div style="padding:7px;margin-top:5px;border-radius:8px;background:#070C17;font-size:11.5px;">
            <strong>[EX] ${esc(e.channelName)} → ${esc(e.shopUserId)}</strong> • ${Number(e.netMmk).toLocaleString()} K (${esc(e.status)})
            ${e.status === 'PENDING' ? `<div style="display:flex;gap:5px;margin-top:4px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-ex" data-id="${esc(e.id)}" data-ok="1">Approve</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-ex" data-id="${esc(e.id)}" data-ok="0">Reject</button></div>` : ''}
          </div>`).join('')}
          ${st.withdrawals.slice(0, 8).map((w) => `<div style="padding:7px;margin-top:5px;border-radius:8px;background:#070C17;font-size:11.5px;">
            <strong>[WD] ${esc(w.userName)} — <span style="color:#FDE047;">${Number(w.netMmk).toLocaleString()} K</span></strong> (${esc(w.bankName)} • ${esc(w.accountNumber)}) • ${esc(w.status)}
            ${w.status === 'PENDING' ? `<div style="display:flex;gap:5px;margin-top:4px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-wd" data-id="${esc(w.id)}" data-ok="1">PAID</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-wd" data-id="${esc(w.id)}" data-ok="0">Reject</button></div>` : ''}
          </div>`).join('') || (!st.exchanges.length ? '<div style="color:#94A3B8;font-size:11.5px;margin-top:4px;">မရှိသေးပါ</div>' : '')}
        </div>
      </div>`;
      slotOrd.querySelector('#fSaveBtn').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({
          autoApproveGiftBankSlip: slotOrd.querySelector('#fAutoG').checked,
          autoApproveGiftExchange: slotOrd.querySelector('#fAutoE').checked,
          autoApproveBankWithdraw: slotOrd.querySelector('#fAutoW').checked,
          autoApproveShopTopup: slotOrd.querySelector('#fAutoT').checked,
          giftExchangeRatePercent: Number(slotOrd.querySelector('#fRate').value || 90),
          giftExchangeMinMmk: Number(slotOrd.querySelector('#fExMin').value || 1000),
          withdrawMinMmk: Number(slotOrd.querySelector('#fWdMin').value || 10000),
          withdrawFeePercent: Number(slotOrd.querySelector('#fWdFee').value || 5),
        }) });
        toast('ငွေစနစ် Settings သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      slotOrd.querySelectorAll('.f-go').forEach((b) => { b.onclick = async () => { await origFetch(`/api/suite/admin/finance/gift-order/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
      slotOrd.querySelectorAll('.f-ex').forEach((b) => { b.onclick = async () => { await origFetch(`/api/suite/admin/finance/exchange/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
      slotOrd.querySelectorAll('.f-wd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/suite/admin/finance/withdraw/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
    }

    // 2. IN #panel-studio-accounts -> Blue Mark 3-Step Face Scan Review + TV-ID/ST-ID Search & Direct Grant
    const slotBm = ensureInPlaceSlot('panel-studio-accounts', 'tsSlotBlueMark');
    if (slotBm) {
      slotBm.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">Blue Mark စီမံခန့်ခွဲမှု (User TV-ID &amp; Studio ST-ID ရှာဖွေပေး/ဖြုတ် + 3-Step Face Scan)</strong>
        <span class="ts-pill ts-pill-gold">Pending: ${sm.pendingBlueMarks || 0}</span>
      </div>
      <div class="ts-card" style="margin-bottom:10px;border-color:rgba(56,189,248,0.35);">
        <strong style="font-size:13px;display:block;margin-bottom:7px;">Blue Mark စနစ် ထိန်းချုပ်မှုများ</strong>
        <div class="ts-perm-grid">
          <label class="ts-perm-row"><span>Blue Mark လျှောက်ထားမှု ဖွင့်မည်</span><input type="checkbox" id="bmSysEn" ${s.blueMarkEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>၁ လ အခမဲ့ အစမ်းသုံး ခွင့်ပြုမည်</span><input type="checkbox" id="bmFreeEn" ${s.blueMarkFreeTrialEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>မျက်နှာစကန်အောင်လျှင် ၁ လ အခမဲ့ ချက်ချင်းဖွင့်ပေးမည်</span><input type="checkbox" id="bmAutoTr" ${s.blueMarkAutoApproveTrial !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>၁ လ — ၃ လ ငွေပေးချေသက်တမ်းတိုး ခွင့်ပြုမည်</span><input type="checkbox" id="bmPaidEn" ${s.blueMarkPaidEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
        </div>
        <div class="ts-grid-2" style="margin-top:8px;">
          <div><label class="ts-lbl">တစ်လ ဈေးနှုန်း (MMK)</label><input id="bmPriceM" type="number" class="ts-input" value="${Number(s.blueMarkMonthlyPriceMmk || 15000)}"/></div>
          <div><label class="ts-lbl">အနည်းဆုံး အသက်</label><input id="bmAgeM" type="number" class="ts-input" value="${Number(s.blueMarkMinAge || 16)}"/></div>
        </div>
        <button type="button" id="bmCfgSave" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:8px;">Blue Mark Settings သိမ်းမည်</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <input id="bmSearchQ" class="ts-input" style="flex:1;min-width:170px;" placeholder="အကောင့် ID၊ အမည် သို့မဟုတ် Gmail ရှာပါ"/>
        <select id="bmDirectMo" class="ts-select" style="width:105px;"><option value="1">၁ လ</option><option value="2">၂ လ</option><option value="3">၃ လ</option></select>
        <button type="button" id="bmSearchBtn" class="ts-btn ts-btn-primary ts-btn-sm">ရှာမည်</button>
      </div>
      <div id="bmSearchOut" style="margin-bottom:10px;"></div>
      ${st.blueMarkApps.slice(0, 12).map((a) => `<div style="padding:10px;margin-top:6px;border-radius:10px;background:#070C17;display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;">
        ${a.facePhotoUrl ? `<a href="${esc(a.facePhotoUrl)}" target="_blank"><img src="${esc(a.facePhotoUrl)}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/></a>` : ''}
        <div style="flex:1;min-width:200px;font-size:12px;">
          <div><strong>${esc(a.fullName)} (${esc(a.actorId)})</strong> <span class="ts-pill">${esc(a.actorType.toUpperCase())}</span> <span class="ts-pill ts-pill-gold">${a.isFreeTrial ? '1-Mo Free' : `${a.planMonths} Mo`}</span></div>
          <div style="color:#CBD5E1;margin:3px 0;">အသက်: ${esc(a.age)} • ${esc(a.phone)} • ${esc(a.gmail)}</div>
          <div style="color:#6EE7B7;">Face Scan: <strong>${a.faceLivenessScore}%</strong> • Status: <strong>${esc(a.status)}</strong></div>
          ${a.txId ? `<div style="color:#FDE047;">Slip: ${esc(a.bankName)} • TX: ${esc(a.txId)} ${a.slipUrl ? `<a href="${esc(a.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
          ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm bm-dec" data-id="${esc(a.id)}" data-ok="1" data-mo="${a.planMonths}">အတည်ပြု (${a.planMonths} လ)</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm bm-dec" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}
        </div>
      </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">Blue Mark လျှောက်လွှာ မရှိသေးပါ။</div>'}`;
      const runSearch = async () => {
        const q = slotBm.querySelector('#bmSearchQ').value.trim();
        const res = await (await origFetch(`/api/suite/admin/accounts/search?q=${encodeURIComponent(q)}`, { headers: hdr() })).json();
        const out = slotBm.querySelector('#bmSearchOut');
        out.innerHTML = (res?.results || []).map((u) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;margin-top:5px;border-radius:9px;background:#070C17;font-size:12px;">
          <div><strong>${esc(u.name)}</strong> (${esc(u.id)}) <span class="ts-pill">${esc(u.type.toUpperCase())}</span> ${u.verified ? '<span class="ts-pill ts-pill-green">VERIFIED</span>' : ''}</div>
          <div style="display:flex;gap:6px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm bm-dir" data-id="${esc(u.id)}" data-g="1">ပေးမည်</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm bm-dir" data-id="${esc(u.id)}" data-g="0">ဖြုတ်မည်</button></div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">အကောင့် မတွေ့ပါ။</div>';
        out.querySelectorAll('.bm-dir').forEach((b) => {
          b.onclick = async () => {
            const mo = Number(slotBm.querySelector('#bmDirectMo').value || 1);
            await origFetch('/api/suite/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: b.dataset.id, grant: b.dataset.g === '1', months: mo }) });
            toast(b.dataset.g === '1' ? `Blue Mark (${mo} လ) ပေးပြီးပါပြီ` : 'Blue Mark ဖြုတ်ပြီးပါပြီ');
            runSearch(); loadAdminSuite();
          };
        });
      };
      slotBm.querySelector('#bmCfgSave').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({
          blueMarkEnabled: slotBm.querySelector('#bmSysEn').checked,
          blueMarkFreeTrialEnabled: slotBm.querySelector('#bmFreeEn').checked,
          blueMarkAutoApproveTrial: slotBm.querySelector('#bmAutoTr').checked,
          blueMarkPaidEnabled: slotBm.querySelector('#bmPaidEn').checked,
          blueMarkMonthlyPriceMmk: Number(slotBm.querySelector('#bmPriceM').value || 15000),
          blueMarkMinAge: Number(slotBm.querySelector('#bmAgeM').value || 16),
        }) });
        toast('Blue Mark Settings သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      slotBm.querySelector('#bmSearchBtn').onclick = runSearch;
      slotBm.querySelectorAll('.bm-dec').forEach((b) => {
        b.onclick = async () => {
          await origFetch(`/api/suite/admin/bluemark/decision/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1', months: Number(b.dataset.mo || 1) }) });
          toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 3. IN #panel-users -> Real Phone Model Viewer & 2-Device Security Monitor (Shop + Studio)
    const slotDev = ensureInPlaceSlot('panel-users', 'tsSlotDevices');
    if (slotDev) {
      const mList = stateData.multiDeviceAccounts || [], flat = stateData.devicesFlat || [];
      slotDev.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">ဝင်ထားသော ဖုန်းအမျိုးအစားနှင့် ဖုန်း ၂ လုံး လုံခြုံရေး (User &amp; Studio)</strong>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;"><input type="checkbox" id="dStrict2" ${s.strictTwoDeviceSecurity ? 'checked' : ''} style="width:16px;height:16px;"/> ဖုန်း ၂ လုံး တင်းကြပ်စစ်မည် <button type="button" id="dSaveSec" class="ts-btn ts-btn-primary ts-btn-sm">သိမ်း</button></label>
      </div>
      ${mList.length ? mList.map((m) => `<div style="padding:8px;margin-bottom:8px;border-radius:10px;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.45);font-size:12px;">
        <strong style="color:#FCA5A5;">သတိပေးချက်: ${esc(m.actorId)} — စက် ${m.active.length} လုံး ဝင်ရောက်နေသည်</strong>
        ${m.active.map((dv) => `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;"><span>${esc(dv.model)} (${esc(dv.os)} • ${esc(dv.browser)} • ${esc(dv.country)})</span><button type="button" class="ts-btn ts-btn-danger ts-btn-sm d-blk" data-a="${esc(dv.actorId)}" data-d="${esc(dv.deviceId)}" data-b="1">ထွက်ခိုင်း/Block</button></div>`).join('')}
      </div>`).join('') : ''}
      <div style="max-height:220px;overflow-y:auto;">
        ${flat.slice(0, 30).map((dv) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;margin-bottom:4px;border-radius:8px;background:#070C17;font-size:11.5px;">
          <span><strong>${esc(dv.actorName)} (${esc(dv.actorId)})</strong> [${esc(dv.actorType.toUpperCase())}] — <strong>${esc(dv.model)}</strong> (${esc(dv.os)} • ${esc(dv.country)})</span>
          <button type="button" class="ts-btn ts-btn-sm ${dv.blocked ? 'ts-btn-success' : 'ts-btn-danger'} d-blk" data-a="${esc(dv.actorId)}" data-d="${esc(dv.deviceId)}" data-b="${dv.blocked ? '0' : '1'}">${dv.blocked ? 'Unblock' : 'Block'}</button>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">ဖုန်းဝင်ရောက်မှု မှတ်တမ်း မရှိသေးပါ။</div>'}
      </div>`;
      slotDev.querySelector('#dSaveSec').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ strictTwoDeviceSecurity: slotDev.querySelector('#dStrict2').checked }) });
        toast('လုံခြုံရေး Setting သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      slotDev.querySelectorAll('.d-blk').forEach((b) => {
        b.onclick = async () => {
          await origFetch('/api/suite/admin/devices/block', { method: 'POST', headers: hdr(), body: JSON.stringify({ actorId: b.dataset.a, deviceId: b.dataset.d, blocked: b.dataset.b === '1' }) });
          toast('စက်အခြေအနေ ပြောင်းလဲပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 4. IN #panel-support -> Reports (Temp/Perm Ban) & Ban Appeals
    const slotRep = ensureInPlaceSlot('panel-support', 'tsSlotReports');
    if (slotRep) {
      slotRep.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">တိုင်ကြားမှုများ (Temp/Perm Ban) နှင့် အယူခံလွှာများ</strong>
        <span class="ts-pill ts-pill-red">Open: ${(sm.openReports || 0) + (sm.pendingAppeals || 0)}</span>
      </div>
      <div class="ts-card" style="margin-bottom:12px;border-color:rgba(56,189,248,0.4);">
        <strong style="font-size:14.5px;display:block;margin-bottom:8px;">User နှင့် Studio သို့ နိုတီ တိုက်ရိုက်ပေးပို့ရန် (Real-Time + ဖုန်းနိုတီ)</strong>
        <div class="ts-grid-2">
          <select id="admNfPl" class="ts-select"><option value="all">TIVO SHOP + TIVO STUDIO (၂ ခုလုံး)</option><option value="shop">TIVO SHOP Users သီးသန့်</option><option value="studio">TIVO STUDIO Creators သီးသန့်</option></select>
          <select id="admNfSv" class="ts-select"><option value="info">သတင်းအချက်အလက်</option><option value="success">အောင်မြင်မှု / ပရိုမိုးရှင်း</option><option value="danger">အရေးကြီး သတိပေးချက်</option></select>
          <input id="admNfTi" class="ts-input" placeholder="နိုတီ ခေါင်းစဉ်"/>
          <input id="admNfId" class="ts-input" placeholder="သီးသန့်ပို့လိုသော အကောင့် ID (ချန်ထားလျှင် အားလုံး)"/>
        </div>
        <textarea id="admNfMsg" class="ts-textarea" rows="2" style="margin-top:7px;" placeholder="ပေးပို့လိုသော အသိပေးစာသား"></textarea>
        <button type="button" id="admNfSend" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:8px;">နိုတီ ချက်ချင်းပေးပို့မည်</button>
      </div>
      <div class="ts-grid-2">
        <div><strong style="font-size:13px;">တိုင်ကြားမှုများ (${st.reports.length})</strong>
          ${st.reports.slice(0, 12).map((r) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:11.5px;">
            <strong>[${esc(r.category)}]</strong> ${esc(r.reporterName)} → <strong style="color:#FCA5A5;">${esc(r.targetName)}</strong> (${esc(r.status)})
            <div style="color:#FDE047;margin-top:2px;">"${esc(r.reason)}"</div>
            ${r.status === 'OPEN' ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
              <select class="ts-select r-hrs" data-id="${esc(r.id)}" style="width:auto;padding:4px 7px;"><option value="24">24h</option><option value="72">3d</option><option value="168">7d</option><option value="720">30d</option></select>
              <button type="button" class="ts-btn ts-btn-gold ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button>
              <button type="button" class="ts-btn ts-btn-danger ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="perm_ban">အပြီး Ban</button>
              <button type="button" class="ts-btn ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="dismiss">ပိတ်</button>
            </div>` : ''}
          </div>`).join('') || '<div style="color:#94A3B8;font-size:11.5px;margin-top:4px;">မရှိသေးပါ</div>'}
        </div>
        <div><strong style="font-size:13px;">အယူခံလွှာများ (${st.appeals.length})</strong>
          ${st.appeals.slice(0, 12).map((a) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:11.5px;">
            <strong>${esc(a.actorName)} (${esc(a.actorId)})</strong> • ${esc(a.status)}
            <div style="color:#CBD5E1;margin-top:2px;">${esc(a.message)}</div>
            ${a.status === 'PENDING' ? `<div style="display:flex;gap:5px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm a-dec" data-id="${esc(a.id)}" data-ok="1">Unban</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm a-dec" data-id="${esc(a.id)}" data-ok="0">Reject</button></div>` : ''}
          </div>`).join('') || '<div style="color:#94A3B8;font-size:11.5px;margin-top:4px;">မရှိသေးပါ</div>'}
        </div>
      </div>`;
      slotRep.querySelector('#admNfSend').onclick = async () => {
        const title = slotRep.querySelector('#admNfTi').value.trim();
        const message = slotRep.querySelector('#admNfMsg').value.trim();
        if (!title || !message) return toast('ခေါင်းစဉ်နှင့် စာသား အပြည့်အစုံ ရေးပါ', false);
        const r = await (await origFetch('/api/suite/admin/notifications/broadcast', {
          method: 'POST', headers: hdr(),
          body: JSON.stringify({
            targetPlatform: slotRep.querySelector('#admNfPl').value,
            severity: slotRep.querySelector('#admNfSv').value,
            targetActorId: slotRep.querySelector('#admNfId').value.trim(),
            title, message,
          }),
        })).json();
        if (r.ok) { toast('နိုတီ ချက်ချင်းပေးပို့ပြီးပါပြီ'); slotRep.querySelector('#admNfTi').value = ''; slotRep.querySelector('#admNfMsg').value = ''; }
        else toast(r.error || 'မအောင်မြင်ပါ', false);
      };
      slotRep.querySelectorAll('.r-act').forEach((b) => {
        b.onclick = async () => {
          const hrs = Number(slotRep.querySelector(`.r-hrs[data-id="${b.dataset.id}"]`)?.value || 24);
          await origFetch(`/api/suite/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, hours: hrs }) });
          toast('အရေးယူပြီးပါပြီ'); loadAdminSuite();
        };
      });
      slotRep.querySelectorAll('.a-dec').forEach((b) => {
        b.onclick = async () => {
          await origFetch(`/api/suite/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) });
          toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 5. IN #panel-backup -> Real Country Geo-Blocking (HTTP 451) + Feature Controls (Auto-Update hidden!)
    const slotGeo = ensureInPlaceSlot('panel-backup', 'tsSlotGeo');
    if (slotGeo) {
      slotGeo.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">နိုင်ငံအလိုက် ပိတ်ပင်ခြင်း (Real IP Geo-Blocking — HTTP 451) နှင့် စနစ်ထိန်းချုပ်မှု</strong>
        <span class="ts-pill ${s.geoBlockEnabled ? 'ts-pill-red' : 'ts-pill-green'}">${s.geoBlockEnabled ? 'GEO-BLOCK ON' : 'GEO-BLOCK OFF'}</span>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer;"><input type="checkbox" id="gEn" ${s.geoBlockEnabled ? 'checked' : ''} style="width:18px;height:18px;"/> နိုင်ငံအလိုက် ပိတ်ပင်မှု ဖွင့်မည် (Shop + Studio ၂ ခုလုံး)</label>
      <label class="ts-lbl">ပိတ်ပင်မည့် နိုင်ငံကုဒ်များ (ISO-2 ဥပမာ: CN, KP, RU — ကော်မာခံ၍ ရေးပါ)</label>
      <input id="gCodes" class="ts-input" value="${esc((s.blockedCountries || []).join(', '))}" placeholder="နိုင်ငံကုဒ်များ (ကော်မာခံ၍ ရေးပါ)"/>
      <div class="ts-perm-grid" style="margin-top:10px;">
        <label class="ts-perm-row"><span>TIVO SHOP ချိတ်မှ Studio Live မြင်ခွင့်ပြုမည်</span><input type="checkbox" id="cLink" ${s.requireLinkedShopForLive ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>TIVO STUDIO Live ထုတ်လွှင့်ခွင့်</span><input type="checkbox" id="cLive" ${s.allowLiveStreaming ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>စိန် / UC လက်ဆောင်စနစ်</span><input type="checkbox" id="cDia" ${s.allowDiamondUcGifts ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>Live လက်ဆောင် AI Voice TTS</span><input type="checkbox" id="cTts" ${s.allowGiftTtsVoice ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>YouTube Highlight Upload</span><input type="checkbox" id="cVid" ${s.allowVideoUploads ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        <label class="ts-perm-row"><span>Blue Mark ၁ လ အခမဲ့ အစမ်းသုံး</span><input type="checkbox" id="cBmF" ${s.blueMarkFreeTrialEnabled ? 'checked' : ''} style="width:18px;height:18px;"/></label>
      </div>
      <button type="button" id="gSaveAll" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:10px;">နိုင်ငံဘန်းနှင့် စနစ် Settings သိမ်းမည်</button>
      <div class="ts-card" style="margin-top:12px;border-color:rgba(56,189,248,0.4);">
        <strong style="font-size:14.5px;display:block;margin-bottom:6px;">တရားဝင် အပ်ဒိတ် ထုတ်ပြန်ရန် (Auto-Update ပိတ်ထားပြီး — Admin ထုတ်ပြန်မှသာ ပေါ်မည်)</strong>
        <div class="ts-grid-2">
          <div style="padding:10px;border-radius:10px;background:#070C17;">
            <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="relShEn" ${st.manualReleases?.shop?.enabled ? 'checked' : ''} style="width:17px;height:17px;"/> <strong>TIVO SHOP Update ဖွင့်မည်</strong></label>
            <input id="relShVer" class="ts-input" value="${esc(st.manualReleases?.shop?.latestVersion || '45.5.0')}" placeholder="ဗာရှင်းနံပါတ်"/>
            <textarea id="relShNote" class="ts-textarea" rows="2" style="margin-top:6px;" placeholder="အပ်ဒိတ် မှတ်ချက်">${esc(st.manualReleases?.shop?.notes || '')}</textarea>
          </div>
          <div style="padding:10px;border-radius:10px;background:#070C17;">
            <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="relStEn" ${st.manualReleases?.studio?.enabled ? 'checked' : ''} style="width:17px;height:17px;"/> <strong>TIVO STUDIO Update ဖွင့်မည်</strong></label>
            <input id="relStVer" class="ts-input" value="${esc(st.manualReleases?.studio?.latestVersion || '45.5.0')}" placeholder="ဗာရှင်းနံပါတ်"/>
            <textarea id="relStNote" class="ts-textarea" rows="2" style="margin-top:6px;" placeholder="အပ်ဒိတ် မှတ်ချက်">${esc(st.manualReleases?.studio?.notes || '')}</textarea>
          </div>
        </div>
        <button type="button" id="relPubBtn" class="ts-btn ts-btn-success ts-btn-sm" style="margin-top:9px;">တရားဝင် အပ်ဒိတ် သိမ်းဆည်းထုတ်ပြန်မည်</button>
      </div>`;
      slotGeo.querySelector('#gSaveAll').onclick = async () => {
        await origFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({
          geoBlockEnabled: slotGeo.querySelector('#gEn').checked,
          blockedCountries: slotGeo.querySelector('#gCodes').value,
          requireLinkedShopForLive: slotGeo.querySelector('#cLink').checked,
          allowLiveStreaming: slotGeo.querySelector('#cLive').checked,
          allowDiamondUcGifts: slotGeo.querySelector('#cDia').checked,
          allowGiftTtsVoice: slotGeo.querySelector('#cTts').checked,
          allowVideoUploads: slotGeo.querySelector('#cVid').checked,
          blueMarkFreeTrialEnabled: slotGeo.querySelector('#cBmF').checked,
        }) });
        toast('နိုင်ငံဘန်းနှင့် စနစ် Settings သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      slotGeo.querySelector('#relPubBtn').onclick = async () => {
        await origFetch('/api/suite/admin/release-info', { method: 'POST', headers: hdr(), body: JSON.stringify({
          shop: { enabled: slotGeo.querySelector('#relShEn').checked, latestVersion: slotGeo.querySelector('#relShVer').value.trim() || '45.5.0', notes: slotGeo.querySelector('#relShNote').value.trim(), apkUrl: '/api/v48/download-shop-apk' },
          studio: { enabled: slotGeo.querySelector('#relStEn').checked, latestVersion: slotGeo.querySelector('#relStVer').value.trim() || '45.5.0', notes: slotGeo.querySelector('#relStNote').value.trim(), apkUrl: '/api/v48/download-studio-apk' },
        }) });
        toast('တရားဝင် အပ်ဒိတ် သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
    }
  }

  document.addEventListener('click', (e) => { if (e.target.closest('button[data-panel]')) setTimeout(loadAdminSuite, 120); }, true);
  setTimeout(loadAdminSuite, 450);
  setTimeout(cleanExistingAdminLabels, 1500);
})();
