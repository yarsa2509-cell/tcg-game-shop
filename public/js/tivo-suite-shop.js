(function () {
  'use strict';
  const p = location.pathname.toLowerCase();
  if (p.includes('admin') || p.includes('studio')) return;

  const S = window.TIVO_SUITE;
  if (!S) return;
  const { api, esc, toast, getToken, authHdr, speakGiftVoice } = S;

  // 1. REMOVE STUDIO GUIDE / STUDIO APK CARDS FROM TIVO SHOP (per user requirement!)
  function purgeStudioGuideFromShop() {
    document.querySelectorAll('#studioGuideCard, #openStudioGuideBtn, #studioApkDownloadCard, [data-studio-guide]').forEach((el) => el.remove());
    document.querySelectorAll('section, article, .card, .profile-row, button, a, div').forEach((el) => {
      if (el.children.length > 6) return;
      const tx = (el.textContent || '').trim();
      if (tx.length > 0 && tx.length < 180 && /Studio\s*APK\s*နှင့်\s*လမ်းညွှန်|TIVO\s*STUDIO\s*လမ်းညွှန်|Studio\s*လမ်းညွှန်/i.test(tx)) {
        el.remove();
      }
    });
  }

  // 2. FLOATING SVG HEART ON SCREEN TAP
  function spawnFloatingHeart(x, y) {
    const h = document.createElement('div');
    h.className = 'ts-float-heart';
    h.style.left = `${x}px`;
    h.style.top = `${y}px`;
    const hue = ['#EF4444', '#F43F5E', '#EC4899', '#FB7185'][Math.floor(Math.random() * 4)];
    h.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="${hue}"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1100);
  }

  // 3. LIVE GIFT & CONDITIONAL DIAMOND/UC MODAL (WALLET OR DIRECT BANK SLIP + CHAR LIMIT)
  async function openGiftModal(studioId, initialKind = 'gift') {
    if (!getToken()) return toast('လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် ဝင်ပါ', false);
    const cfg = await (await fetch(api(`/api/suite/public-config?studioId=${encodeURIComponent(studioId || '')}`), { cache: 'no-store' })).json();
    const gifts = cfg.giftCatalog || [];
    const diaEnabled = Boolean(cfg.diamondEnabled && (cfg.diamondPacks || []).length);
    const diaPacks = cfg.diamondPacks || [];
    const banks = cfg.banks || [];

    let kind = (initialKind === 'diamond' && diaEnabled) ? 'diamond' : 'gift';
    let selected = kind === 'diamond' ? diaPacks[0] : gifts[0];
    let payMethod = 'wallet';
    let slipB64 = '';

    document.getElementById('tsGiftModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsGiftModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">လက်ဆောင် ပေးပို့ရန်</strong>
        <button type="button" id="tsGfX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <div class="ts-tabs">
        <button type="button" class="ts-tab ${kind === 'gift' ? 'active' : ''}" data-gk="gift">လက်ဆောင်များ (100 — 100,000 K)</button>
        ${diaEnabled ? `<button type="button" class="ts-tab ${kind === 'diamond' ? 'active' : ''}" data-gk="diamond">${esc(cfg.diamondGame)} စိန် / UC လက်ဆောင်</button>` : ''}
      </div>
      <div id="tsGfGrid" class="ts-grid-3" style="max-height:220px;overflow-y:auto;margin-bottom:10px;"></div>
      <div class="ts-card" style="padding:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
          <strong id="tsGfSelLbl">-</strong>
          <small id="tsGfCharCnt" style="color:#38BDF8;">0 / 20 စာလုံး</small>
        </div>
        <input id="tsGfMsg" class="ts-input" style="margin-top:6px;" placeholder="အသံဖြင့် ဖတ်ပြစေလိုသော မှတ်ချက် (ဥပမာ — ဘာလုပ်နေလဲ)"/>
      </div>
      <div class="ts-tabs" style="margin-bottom:8px;">
        <button type="button" class="ts-tab active" data-pm="wallet">TIVO SHOP Wallet</button>
        <button type="button" class="ts-tab" data-pm="bank">ဘဏ်တိုက်ရိုက်ငွေလွှဲ (Slip)</button>
      </div>
      <div id="tsGfBankBox" style="display:none;margin-bottom:10px;">
        <select id="tsGfBank" class="ts-select">
          ${banks.length ? banks.map((b) => `<option value="${esc(b.name || b.bankName)}">${esc(b.name || b.bankName)} — ${esc(b.number || b.accountNumber || '')}</option>`).join('') : '<option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option>'}
        </select>
        <input id="tsGfTx" class="ts-input" style="margin-top:6px;" placeholder="ငွေလွှဲနံပါတ် (TX ID) *"/>
        <input id="tsGfSlip" type="file" accept="image/*" class="ts-input" style="margin-top:6px;"/>
      </div>
      <button type="button" id="tsGfSend" class="ts-btn ts-btn-gold ts-btn-block">လက်ဆောင် ပေးပို့မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsGfX').onclick = () => ov.remove();

    const msgInp = ov.querySelector('#tsGfMsg');
    const updateSelMeta = () => {
      if (!selected) return;
      const mc = Number(selected.maxChars || 30);
      msgInp.maxLength = mc;
      if (msgInp.value.length > mc) msgInp.value = msgInp.value.slice(0, mc);
      ov.querySelector('#tsGfSelLbl').textContent = `${kind === 'diamond' ? selected.label : selected.labelMy} — ${Number(selected.priceMmk).toLocaleString()} MMK`;
      ov.querySelector('#tsGfCharCnt').textContent = `${msgInp.value.length} / ${mc} စာလုံး`;
      ov.querySelector('#tsGfSend').textContent = `ပေးပို့မည် (${Number(selected.priceMmk).toLocaleString()} MMK)`;
    };
    msgInp.oninput = updateSelMeta;

    const renderGrid = () => {
      const list = kind === 'diamond' ? diaPacks : gifts;
      if (!selected || !list.some((x) => x.id === selected.id)) selected = list[0];
      const grid = ov.querySelector('#tsGfGrid');
      grid.innerHTML = list.map((g) => `<button type="button" class="ts-gift-tile ${selected?.id === g.id ? 'selected' : ''}" data-gid="${esc(g.id)}">
        <strong>${esc(kind === 'diamond' ? g.label : g.labelMy)}</strong>
        <small>${Number(g.priceMmk).toLocaleString()} K</small>
        <em>စာလုံး ${g.maxChars} လုံး</em>
      </button>`).join('');
      grid.querySelectorAll('[data-gid]').forEach((b) => {
        b.onclick = () => { selected = list.find((x) => x.id === b.dataset.gid); renderGrid(); };
      });
      updateSelMeta();
    };

    ov.querySelectorAll('[data-gk]').forEach((tb) => {
      tb.onclick = () => {
        kind = tb.dataset.gk;
        ov.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('active', x === tb));
        renderGrid();
      };
    });
    ov.querySelectorAll('[data-pm]').forEach((tb) => {
      tb.onclick = () => {
        payMethod = tb.dataset.pm;
        ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === tb));
        ov.querySelector('#tsGfBankBox').style.display = payMethod === 'bank' ? 'block' : 'none';
      };
    });
    ov.querySelector('#tsGfSlip').onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const rd = new FileReader(); rd.onload = () => { slipB64 = String(rd.result || ''); }; rd.readAsDataURL(f);
    };
    ov.querySelector('#tsGfSend').onclick = async () => {
      if (!selected) return;
      const btn = ov.querySelector('#tsGfSend'); btn.disabled = true;
      try {
        const r = await (await fetch(api('/api/suite/live/send-gift'), {
          method: 'POST', headers: authHdr(),
          body: JSON.stringify({
            kind, studioId: studioId || 'main', roomId: studioId || 'main',
            giftId: selected.id, message: msgInp.value.trim(),
            paymentMethod: payMethod,
            bankName: ov.querySelector('#tsGfBank').value,
            txId: ov.querySelector('#tsGfTx').value.trim(),
            slipBase64: slipB64,
          }),
        })).json();
        if (r.ok) { toast(r.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); }
        else toast(r.error || 'မအောင်မြင်ပါ', false);
      } finally { btn.disabled = false; }
    };
    renderGrid();
  }

  // 4. LIVE WATCH PAGE (TAP-TO-HEART + GIFT DOCK + YOUTUBE-STYLE HIGHLIGHTS)
  async function mountLivePageFeatures() {
    if (!p.includes('live')) return;
    const main = document.querySelector('main, .live-container, .container') || document.body;
    const getActiveStudioId = () => document.querySelector('[data-studio-id]')?.getAttribute('data-studio-id') || window.currentLiveStudioId || 'main';

    // Tap anywhere on the live video stage to send hearts!
    const stage = document.querySelector('#liveVideoWrap, .live-player-wrap, .live-video-box, video')?.parentElement;
    let pendingHearts = 0, heartFlushTimer = null;
    const sendTapHeart = (x, y) => {
      spawnFloatingHeart(x, y);
      pendingHearts += 1;
      const cntEl = document.getElementById('tsLiveHeartCnt');
      if (cntEl) cntEl.textContent = String(Number(cntEl.textContent || 0) + 1);
      clearTimeout(heartFlushTimer);
      heartFlushTimer = setTimeout(() => {
        const c = pendingHearts; pendingHearts = 0;
        fetch(api('/api/suite/live/heart'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId: getActiveStudioId(), count: c }) }).catch(() => {});
      }, 380);
    };
    if (stage && !stage.dataset.tsHeartBound) {
      stage.dataset.tsHeartBound = '1';
      stage.addEventListener('click', (e) => {
        if (e.target.closest('button, input, select, a')) return;
        sendTapHeart(e.clientX, e.clientY);
      });
    }

    // Live Interaction Bar (Hearts, Gift, Conditional Diamond, Follow, Report)
    if (!document.getElementById('tsLiveDock')) {
      const dock = document.createElement('div');
      dock.id = 'tsLiveDock';
      dock.className = 'ts-live-dock';
      dock.innerHTML = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <button type="button" id="tsBtnHeart" class="ts-btn ts-btn-danger ts-btn-sm">အသဲပေး (<span id="tsLiveHeartCnt">0</span>)</button>
        <button type="button" id="tsBtnGift" class="ts-btn ts-btn-gold ts-btn-sm">လက်ဆောင်ပေး</button>
        <button type="button" id="tsBtnDia" class="ts-btn ts-btn-primary ts-btn-sm" style="display:none;">စိန် / UC ပေး</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button type="button" id="tsBtnFollow" class="ts-btn ts-btn-sm">စောင့်ကြည့်မည်</button>
        <button type="button" id="tsBtnRpt" class="ts-btn ts-btn-sm">တိုင်ကြား</button>
      </div>`;
      if (stage?.parentElement) stage.parentElement.insertBefore(dock, stage.nextSibling);
      else main.prepend(dock);

      dock.querySelector('#tsBtnHeart').onclick = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        sendTapHeart(r.left + r.width / 2, r.top);
      };
      dock.querySelector('#tsBtnGift').onclick = () => openGiftModal(getActiveStudioId(), 'gift');
      dock.querySelector('#tsBtnDia').onclick = () => openGiftModal(getActiveStudioId(), 'diamond');
      dock.querySelector('#tsBtnFollow').onclick = async () => {
        const r = await (await fetch(api('/api/suite/follow'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ targetId: getActiveStudioId() }) })).json();
        if (r.ok) { dock.querySelector('#tsBtnFollow').textContent = r.following ? 'စောင့်ကြည့်နေသည်' : 'စောင့်ကြည့်မည်'; toast(r.following ? 'စောင့်ကြည့်စာရင်း ထည့်ပြီးပါပြီ' : 'ပယ်ဖျက်ပြီးပါပြီ'); }
        else toast(r.error || 'အကောင့်ဝင်ပါ', false);
      };
      dock.querySelector('#tsBtnRpt').onclick = () => S.openReportModal({ targetId: getActiveStudioId() });

      // Check whether streamer entered Game ID so Diamond button ONLY appears if set!
      try {
        const cfg = await (await fetch(api(`/api/suite/public-config?studioId=${encodeURIComponent(getActiveStudioId())}`), { cache: 'no-store' })).json();
        if (cfg?.diamondEnabled) {
          const db = dock.querySelector('#tsBtnDia');
          db.style.display = 'inline-flex';
          db.textContent = `${cfg.diamondGame} စိန် / UC ပေး`;
        }
      } catch (_) {}
    }

    // Real-time Gift Banner + AI TTS Voice on Viewer Screen
    if (typeof io === 'function' && !window._tsLiveSock) {
      window._tsLiveSock = true;
      try {
        const sock = io(API_BASE || undefined);
        sock.on('suite:live-heart', (d) => {
          const el = document.getElementById('tsLiveHeartCnt');
          if (el && d?.totalHearts) el.textContent = String(d.totalHearts);
        });
        sock.on('suite:live-gift', (g) => {
          if (!g) return;
          document.getElementById('tsLiveGiftPop')?.remove();
          const pop = document.createElement('div');
          pop.id = 'tsLiveGiftPop'; pop.className = 'ts-live-gift-pop';
          pop.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png')}" alt=""/>
            <div style="min-width:0;">
              <strong style="display:block;font-size:13px;color:#FACC15;">${esc(g.senderName)} → ${esc(g.giftName)}</strong>
              <div style="font-size:12px;color:#F8FAFC;">${g.message ? esc(g.message) : `+${Number(g.amountMmk || 0).toLocaleString()} MMK`}</div>
            </div>`;
          document.body.appendChild(pop);
          setTimeout(() => pop.remove(), Math.max(4500, Number(g.durationSec || 6) * 1000));
          speakGiftVoice(g.ttsText);
        });
      } catch (_) {}
    }

    // YouTube-Style Highlights & Videos Section
    if (!document.getElementById('tsYtFeedWrap')) {
      const wrap = document.createElement('section');
      wrap.id = 'tsYtFeedWrap';
      wrap.style.cssText = 'margin:18px auto;max-width:1280px;padding:0 12px;';
      wrap.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <strong style="font-size:16px;">Highlights နှင့် Creator ဗီဒီယိုများ</strong>
        <span class="ts-pill">YouTube Style Player</span>
      </div>
      <div id="tsYtGrid" class="ts-yt-grid"></div>`;
      main.appendChild(wrap);
      loadYoutubeHighlights();
    }
  }

  async function loadYoutubeHighlights() {
    const grid = document.getElementById('tsYtGrid');
    if (!grid) return;
    try {
      const d = await (await fetch(api('/api/suite/videos'), { headers: authHdr(), cache: 'no-store' })).json();
      const vids = d?.videos || [];
      if (!vids.length) {
        grid.innerHTML = '<div class="ts-card" style="grid-column:1/-1;text-align:center;color:#94A3B8;">လက်ရှိ Creator ဗီဒီယိုနှင့် Highlight မတင်ရသေးပါ။</div>';
        return;
      }
      grid.innerHTML = vids.map((v) => `<article class="ts-yt-card" data-vid="${esc(v.id)}">
        <div class="ts-yt-media">
          <video src="${esc(v.videoUrl)}" ${v.thumbUrl ? `poster="${esc(v.thumbUrl)}"` : ''} controls playsinline preload="metadata"></video>
        </div>
        <div class="ts-yt-body">
          <div class="ts-yt-row">
            <img class="ts-yt-av" src="${esc(v.avatar || '/assets/images/studio-logo.png')}" alt=""/>
            <div style="min-width:0;flex:1;">
              <strong style="display:block;font-size:13.5px;line-height:1.35;">${esc(v.title)}</strong>
              <div style="font-size:11.5px;color:#94A3B8;margin-top:3px;">
                ${esc(v.channelName)} ${v.verified ? '<span style="color:#38BDF8;font-weight:900;">✓</span>' : ''} • ${esc(v.game)} • <span class="yt-vw">${v.views || 0}</span> views
              </div>
            </div>
          </div>
          <div class="ts-yt-actions">
            <button type="button" class="ts-btn ts-btn-sm ${v.likedByMe ? 'ts-btn-danger' : ''} yt-like">အသဲ (<span class="yt-lk">${v.likesCount || 0}</span>)</button>
            <button type="button" class="ts-btn ts-btn-sm ${v.followingCreator ? 'ts-btn-success' : 'ts-btn-primary'} yt-fol" data-sid="${esc(v.studioId)}">${v.followingCreator ? 'စောင့်ကြည့်နေသည်' : 'စောင့်ကြည့်မည်'} (${v.followersCount || 0})</button>
            <button type="button" class="ts-btn ts-btn-sm yt-rpt" data-sid="${esc(v.studioId)}" data-sn="${esc(v.channelName)}">တိုင်ကြား</button>
          </div>
        </div>
      </article>`).join('');

      grid.querySelectorAll('.ts-yt-card').forEach((card) => {
        const vid = card.dataset.vid;
        const vEl = card.querySelector('video');
        vEl?.addEventListener('play', () => {
          if (vEl.dataset.vwDone) return;
          vEl.dataset.vwDone = '1';
          fetch(api(`/api/suite/videos/${encodeURIComponent(vid)}/interact`), { method: 'POST', headers: authHdr(), body: JSON.stringify({ action: 'view' }) })
            .then((r) => r.json()).then((res) => { if (res.ok) card.querySelector('.yt-vw').textContent = String(res.views); }).catch(() => {});
        });
        card.querySelector('.yt-like').onclick = async (e) => {
          const r = await (await fetch(api(`/api/suite/videos/${encodeURIComponent(vid)}/interact`), { method: 'POST', headers: authHdr(), body: JSON.stringify({ action: 'like' }) })).json();
          if (r.ok) {
            card.querySelector('.yt-lk').textContent = String(r.likesCount);
            e.currentTarget.classList.toggle('ts-btn-danger', Boolean(r.likedByMe));
          } else toast(r.error || 'အကောင့်ဝင်ပါ', false);
        };
        card.querySelector('.yt-fol').onclick = async (e) => {
          const btn = e.currentTarget;
          const r = await (await fetch(api('/api/suite/follow'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ targetId: btn.dataset.sid }) })).json();
          if (r.ok) {
            btn.className = `ts-btn ts-btn-sm ${r.following ? 'ts-btn-success' : 'ts-btn-primary'} yt-fol`;
            btn.textContent = `${r.following ? 'စောင့်ကြည့်နေသည်' : 'စောင့်ကြည့်မည်'} (${r.followersCount})`;
          } else toast(r.error || 'အကောင့်ဝင်ပါ', false);
        };
        card.querySelector('.yt-rpt').onclick = (e) => S.openReportModal({ targetId: e.currentTarget.dataset.sid, targetName: e.currentTarget.dataset.sn });
      });
    } catch (_) {}
  }

  // 5. USER PROFILE PAGE (SOCIAL STATS + BLUE MARK 3-STEP + DEVICES + BAN/REPORT DETAILS)
  async function mountProfilePageFeatures() {
    if (!p.includes('profile') || !getToken()) return;
    try {
      const d = await (await fetch(api('/api/suite/shop/me'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok) return;
      const host = document.querySelector('main, .profile-wrap, .container') || document.body;

      if (!document.getElementById('tsUserSuiteCard')) {
        const box = document.createElement('section');
        box.id = 'tsUserSuiteCard';
        box.style.cssText = 'max-width:680px;margin:12px auto;padding:0 12px;';
        box.innerHTML = `
          ${d.ban ? `<div class="ts-card" style="border-color:rgba(239,68,68,0.6);background:rgba(239,68,68,0.12);">
            <strong style="color:#FCA5A5;display:block;font-size:14px;">အကောင့် ကန့်သတ်ခံထားရပါသည်</strong>
            <div style="font-size:12.5px;color:#F8FAFC;margin-top:5px;">အကြောင်းပြချက်: ${esc(d.ban.reason || 'စည်းကမ်းချိုးဖောက်မှု')}</div>
            <div style="font-size:11.5px;color:#CBD5E1;margin-top:3px;">ကာလ: ${d.ban.permanent ? 'အမြဲတမ်း' : ('ကုန်ဆုံးချိန် — ' + new Date(d.ban.until).toLocaleString())}</div>
            <button type="button" id="tsProfAppealBtn" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:8px;">အယူခံလွှာ တင်မည်</button>
          </div>` : ''}
          <div class="ts-social-4">
            <div class="ts-social-box"><strong>${d.stats.following}</strong><small>စောင့်ကြည့်နေသည်</small></div>
            <div class="ts-social-box"><strong>${d.stats.followers}</strong><small>စောင့်ကြည့်သူ</small></div>
            <div class="ts-social-box"><strong>${d.stats.likes}</strong><small>Like အရေအတွက်</small></div>
            <div class="ts-social-box"><strong>${d.stats.videos}</strong><small>Video အရေအတွက်</small></div>
          </div>
          <div class="ts-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <strong style="font-size:14px;">တရားဝင် Blue Mark အတည်ပြုစနစ်</strong>
                <div style="font-size:12px;color:#94A3B8;margin-top:2px;">${d.verified ? 'Blue Mark သက်တမ်းရှိနေပါသည် ✓' : '၁ လ အခမဲ့ အစမ်းသုံး • တကယ့်မျက်နှာစကန်စနစ်'}</div>
              </div>
              <button type="button" id="tsOpenBmShop" class="ts-btn ts-btn-primary ts-btn-sm">${d.verified ? 'အခြေအနေကြည့်' : 'လျှောက်ထားမည်'}</button>
            </div>
          </div>
          <div class="ts-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <strong style="font-size:13.5px;">ဝင်ရောက်ထားသော ဖုန်း/စက်များ (${d.activeDeviceCount})</strong>
                <div style="font-size:11.5px;color:${d.twoDeviceWarning ? '#FCA5A5' : '#94A3B8'};margin-top:2px;">
                  ${d.twoDeviceWarning ? 'သတိပေးချက်: စက် ၂ လုံးနှင့်အထက် ဝင်ရောက်နေပါသည်' : 'အကောင့်လုံခြုံရေး ပုံမှန်အခြေအနေ'}
                </div>
              </div>
              ${d.activeDeviceCount >= 2 ? '<button type="button" id="tsKillDevs" class="ts-btn ts-btn-danger ts-btn-sm">အခြားစက် ထွက်ခိုင်း</button>' : ''}
            </div>
            <div style="margin-top:8px;font-size:12px;color:#CBD5E1;">
              ${(d.devices || []).map((dv) => `<div style="padding:5px 0;border-top:1px solid rgba(148,163,184,0.12);">${esc(dv.model)} (${esc(dv.os)} • ${esc(dv.browser)}) — ${esc(dv.country || '-')}</div>`).join('')}
            </div>
          </div>
          ${(d.reports || []).length ? `<div class="ts-card">
            <strong style="font-size:13.5px;display:block;margin-bottom:6px;">တိုင်ကြားမှုနှင့် အစီရင်ခံစာ မှတ်တမ်း (${d.reports.length})</strong>
            ${d.reports.slice(0, 6).map((r) => `<div style="padding:7px 9px;margin-bottom:5px;border-radius:9px;background:#070C17;font-size:12px;">
              <strong>[${esc(r.category)}]</strong> ${esc(r.targetName)} — <span style="color:#38BDF8;">${esc(r.status)}</span>
              <div style="color:#CBD5E1;margin-top:2px;">${esc(r.reason)}</div>
              ${r.adminAction ? `<div style="color:#FDE047;margin-top:2px;">အရေးယူမှု: ${esc(r.adminAction)}</div>` : ''}
            </div>`).join('')}
          </div>` : ''}`;
        host.appendChild(box);
        box.querySelector('#tsOpenBmShop').onclick = () => S.openBlueMarkWizard();
        box.querySelector('#tsProfAppealBtn')?.addEventListener('click', () => S.openAppealModal(d.userId));
        box.querySelector('#tsKillDevs')?.addEventListener('click', async () => {
          const r = await (await fetch(api('/api/suite/device/logout-others'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ deviceId: S.getDeviceId() }) })).json();
          toast(r.message || 'ထွက်ခိုင်းပြီးပါပြီ', r.ok);
          location.reload();
        });
      }
    } catch (_) {}
  }

  // 6. WALLET PAGE (BANK CASHOUT FROM TIVO SHOP WALLET)
  async function mountWalletBankCashout() {
    if (!p.includes('wallet') || !getToken() || document.getElementById('tsWalletWdCard')) return;
    const host = document.querySelector('main, .wallet-wrap, .container') || document.body;
    const card = document.createElement('section');
    card.id = 'tsWalletWdCard';
    card.className = 'ts-card';
    card.style.cssText = 'max-width:680px;margin:14px auto;';
    card.innerHTML = `<strong style="font-size:15px;display:block;margin-bottom:4px;">TIVO SHOP Wallet မှ ကိုယ်ပိုင်ဘဏ်သို့ ငွေထုတ်ယူရန်</strong>
      <small style="color:#94A3B8;display:block;margin-bottom:10px;">KBZPay, WavePay, AYA Pay, CB Pay, uab Pay များသို့ တိုက်ရိုက်ထုတ်ယူနိုင်ပါသည်။</small>
      <div class="ts-grid-2">
        <input id="tsWdAmt" type="number" class="ts-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
        <select id="tsWdBank" class="ts-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="CB Pay">CB Pay</option><option value="uab Pay">uab Pay</option></select>
        <input id="tsWdName" class="ts-input" placeholder="ဘဏ်အကောင့်ပိုင်ရှင် အမည် *"/>
        <input id="tsWdNum" class="ts-input" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
      </div>
      <button type="button" id="tsWdGo" class="ts-btn ts-btn-success ts-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>`;
    host.appendChild(card);
    card.querySelector('#tsWdGo').onclick = async () => {
      const r = await (await fetch(api('/api/suite/wallet/withdraw'), {
        method: 'POST', headers: authHdr(),
        body: JSON.stringify({
          amountMmk: Number(card.querySelector('#tsWdAmt').value || 0),
          bankName: card.querySelector('#tsWdBank').value,
          accountName: card.querySelector('#tsWdName').value.trim(),
          accountNumber: card.querySelector('#tsWdNum').value.trim(),
        }),
      })).json();
      if (r.ok) { toast(r.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); card.querySelector('#tsWdAmt').value = ''; }
      else toast(r.error || 'မအောင်မြင်ပါ', false);
    };
  }

  function boot() {
    purgeStudioGuideFromShop();
    mountLivePageFeatures();
    mountProfilePageFeatures();
    mountWalletBankCashout();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(boot, 350); setTimeout(purgeStudioGuideFromShop, 1200); });
  else { setTimeout(boot, 350); setTimeout(purgeStudioGuideFromShop, 1200); }
})();
