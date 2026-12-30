(function () {
  'use strict';
  const p = location.pathname.toLowerCase();
  if (p.includes('admin') || p.includes('studio')) return;

  const S = window.TIVO_SUITE;
  if (!S) return;
  const { api, esc, toast, getToken, authHdr, speakGiftVoice } = S;

  // 1. REMOVE STUDIO GUIDE, APP UPDATE ROW & OLD VERSION PILL FROM TIVO SHOP
  function cleanShopDom() {
    document.querySelectorAll('#openStudioGuideRowBtn, #studioGuideCard, #openStudioGuideBtn, #studioApkDownloadCard, #apkOpenStudioBtn, #apkDownloadStudioBtn, #appUpdateModal, #forceUpdateOverlay').forEach((el) => el.remove());
    // Never show version number on profile hero pill (#profHeroVerPill) — hide until verified Blue Mark replaces it!
    const vp = document.getElementById('profHeroVerPill');
    if (vp && !vp.dataset.tsBmActive) {
      vp.style.display = 'none';
      vp.textContent = '';
    }
    // Remove old NRC-based #blueMarkModal so only the new 3-Step Real Face Scan Wizard opens
    document.getElementById('blueMarkModal')?.remove();
    
    const updBtn = document.getElementById('openAppUpdateBtn');
    if (updBtn && !updBtn.dataset.tsUpdWired) {
      updBtn.dataset.tsUpdWired = '1';
      updBtn.style.display = '';
      const sub = updBtn.querySelector('small, .sub, .row-sub, span:last-child');
      if (sub && /52\.0\.7|43\.0\.0|45\./.test(sub.textContent || '')) sub.textContent = 'နောက်ဆုံးဗာရှင်း စစ်ဆေးရန် နှိပ်ပါ';
      updBtn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        S.openOfficialUpdateModal('shop');
      }, true);
    }
    
    // Scrub any dynamic v52.0.7 / v43.0.0 strings written by legacy profile.js
    const scrubProfileVersions = () => {
      const aboutSub = document.getElementById('subAboutVal');
      if (aboutSub && /52\.0\.7|43\.0\.0|45\.[0-4]/.test(aboutSub.textContent || '')) {
        aboutSub.textContent = 'TIVO SHOP • v45.18.0';
      }
      const aboutVal = document.getElementById('aboutVersionVal');
      if (aboutVal) aboutVal.textContent = 'v45.18.0';
      const uBtn = document.getElementById('openAppUpdateBtn');
      if (uBtn) {
        uBtn.querySelectorAll('small, span, div').forEach((el) => {
          if (el.children.length === 0 && /52\.0\.7|43\.0\.0|45\.[0-4]/.test(el.textContent || '')) {
            el.textContent = 'လက်ရှိဗားရှင်း: v45.18.0 • ဗားရှင်းအသစ် စစ်ဆေးရန်';
          }
        });
      }
    };
    scrubProfileVersions();
    setTimeout(scrubProfileVersions, 700);
    setTimeout(scrubProfileVersions, 1800);

    const updBadge = document.getElementById('profUpdateBadge');
    if (updBadge) updBadge.textContent = 'စစ်ဆေးရန်';
    // Lock #profHeroVerPill against profile.js/config.js overwriting it with version text!
    const vpLock = document.getElementById('profHeroVerPill');
    if (vpLock && !vpLock.dataset.tsObs) {
      vpLock.dataset.tsObs = '1';
      new MutationObserver(() => {
        if (!vpLock.dataset.tsBmMode && /v?\d+\.\d+/i.test(vpLock.textContent || '')) {
          vpLock.style.display = 'none';
          vpLock.textContent = '';
        }
      }).observe(vpLock, { childList: true, characterData: true, subtree: true, attributes: true });
    }

    document.querySelectorAll('#openApkInstallBtn, #openShopApkBtn, #installShopAppBtn, #openInstallBtn, #openApkBtn, button, a').forEach((ib) => {
      if (ib.dataset.tsApkW || ib.closest('#tsAdOv, #tsUpdModal')) return;
      const id = String(ib.id || '');
      const tx = (ib.textContent || '').trim();
      const isApkTrigger = /openApk|installShop|openInstall|apkDownload/i.test(id)
        || (ib.tagName === 'BUTTON' && tx.length < 95 && /TIVO\s*SHOP\s*(ထည့်သွင်းရန်|ဒေါင်းလုဒ်)|Download\s*TIVO\s*SHOP/i.test(tx));
      if (!isApkTrigger) return;
      ib.dataset.tsApkW = '1';
      ib.addEventListener('click', (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        S.openPlayStoreApkCard({ platform: 'shop' });
      }, true);
    });
    
    
    // Clean Studio Guide link & internal Admin wording from TIVO SHOP live.html!
    if (p.includes('live')) {
      document.querySelectorAll('a, button, div').forEach((el) => {
        if (el.children.length > 3) return;
        const tx = (el.textContent || '').trim();
        if (/Studio\s*APK\s*နှင့်\s*လမ်းညွှန်|TIVO\s*Official\s*Live\s*Studio/i.test(tx) && el.id === 'userGoLiveBar') {
          el.style.display = 'none';
        }
        if (el.children.length === 0 && /Admin\s*သို့မဟုတ်\s*Creator/i.test(tx)) {
          el.textContent = tx.replace(/Admin\s*သို့မဟုတ်\s*/gi, '');
        }
      });
    }
    // Clean Shop Profile mixed-language titles cleanly according to selected language!
    if (p.includes('profile') && S.getLang() === 'my') {
      const mapMy = {
        'Display Appearance (Light / Dark)': 'မျက်နှာပြင် အလင်း/အမှောင်',
        'Notifications & Language': 'အသိပေးချက်နှင့် ဘာသာစကား',
        'Change Password': 'စကားဝှက် ပြောင်းရန်',
        'အက်ပ် အပ်ဒိတ် (App Update)': 'အပ်ဒိတ် စစ်ဆေးရန်',
        'အက်ပ်အကြောင်း (Official Verified)': 'TIVO SHOP အကြောင်း',
      };
      document.querySelectorAll('strong, span, div, h3, h4').forEach((el) => {
        if (el.children.length > 0) return;
        const t = (el.textContent || '').trim();
        if (mapMy[t]) el.textContent = mapMy[t];
      });
    }

    if (p.includes('auth')) {
      document.querySelectorAll('button, a').forEach((b) => {
        if (/Google\s*\(Gmail\)\s*ဖြင့်/i.test(b.textContent || '')) {
          b.childNodes.forEach((n) => { if (n.nodeType === 3 && /Google/i.test(n.textContent)) n.textContent = ' Google အကောင့်ဖြင့် ဝင်ရန်'; });
        }
      });
      document.querySelectorAll('input[placeholder*="example@gmail"]').forEach((i) => { i.placeholder = 'Gmail လိပ်စာ'; });
    }
    if (p.includes('profile')) {
      document.querySelectorAll('small, span, div').forEach((el) => {
        if (el.children.length === 0 && /v?52\.0\.7|Official Verified Production/i.test(el.textContent || '')) {
          el.textContent = el.textContent.replace(/v?52\.0\.7/gi, 'v45.18.0').replace(/\s*•\s*Official Verified Production/gi, '');
        }
      });
    }

    const bmBtn = document.getElementById('openBlueMarkBtn');
    if (bmBtn && !bmBtn.dataset.tsBmWired) {
      bmBtn.dataset.tsBmWired = '1';
      bmBtn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        S.openBlueMarkWizard();
      }, true);
    }
  }

  // 2. FLOATING SVG HEART ON SCREEN TAP
  function spawnFloatingHeart(x, y) {
    const h = document.createElement('div');
    h.className = 'ts-float-heart';
    h.style.left = `${x}px`; h.style.top = `${y}px`;
    const hue = ['#EF4444', '#F43F5E', '#EC4899', '#FB7185'][Math.floor(Math.random() * 4)];
    h.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="${hue}"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1100);
  }

  // 3. TIERED GIFT & CONDITIONAL DIAMOND/UC MODAL (WALLET OR DIRECT BANK SLIP + CHAR LIMIT + TTS)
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
        <input id="tsGfMsg" class="ts-input" style="margin-top:6px;" placeholder="အသံဖြင့် ဖတ်ပြစေလိုသော မှတ်ချက်ရေးပါ"/>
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
          method: 'POST', headers: authHdr(), credentials: 'include',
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

  // 4. UPGRADE EXISTING LIVE.HTML CONTROLS IN PLACE (ZERO DUPLICATE BARS!)
  async function mountLivePageFeatures() {
    if (!p.includes('live')) return;
    const getActiveStudioId = () => document.querySelector('[data-studio-id]')?.getAttribute('data-studio-id') || window.currentLiveStudioId || 'main';

    // Tap anywhere on existing #regVideoStage or #ttVideoHost to burst hearts!
    let pendingHearts = 0, heartFlushTimer = null;
    const sendTapHeart = (x, y) => {
      spawnFloatingHeart(x, y);
      pendingHearts += 1;
      clearTimeout(heartFlushTimer);
      heartFlushTimer = setTimeout(() => {
        const c = pendingHearts; pendingHearts = 0;
        fetch(api('/api/suite/live/heart'), { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify({ roomId: getActiveStudioId(), count: c }) }).catch(() => {});
      }, 360);
    };

    ['regVideoStage', 'ttVideoHost'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.tsHeart) {
        el.dataset.tsHeart = '1';
        el.addEventListener('click', (e) => {
          if (e.target.closest('button, input, select, a')) return;
          sendTapHeart(e.clientX, e.clientY);
        });
      }
    });

    // Wire existing #regHeartBurstBtn, #regOpenGiftBtn & #ttGiftReactBtn cleanly!
    const hBtn = document.getElementById('regHeartBurstBtn');
    if (hBtn && !hBtn.dataset.tsWired) {
      hBtn.dataset.tsWired = '1';
      hBtn.addEventListener('click', (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        sendTapHeart(r.left + r.width / 2, r.top);
      });
    }
    ['regOpenGiftBtn', 'ttGiftReactBtn'].forEach((id) => {
      const gb = document.getElementById(id);
      if (gb && !gb.dataset.tsWired) {
        gb.dataset.tsWired = '1';
        gb.addEventListener('click', (e) => {
          e.preventDefault(); e.stopImmediatePropagation();
          openGiftModal(getActiveStudioId(), 'gift');
        }, true);
      }
    });

    // Add conditional Diamond/UC button & Follow/Report next to #regOpenGiftBtn ONLY if not already added
    const giftBtn = document.getElementById('regOpenGiftBtn');
    if (giftBtn?.parentElement && !document.getElementById('tsBtnDia')) {
      const wrap = giftBtn.parentElement;
      const diaBtn = document.createElement('button');
      diaBtn.type = 'button'; diaBtn.id = 'tsBtnDia'; diaBtn.className = 'ts-btn ts-btn-primary ts-btn-sm';
      diaBtn.style.display = 'none'; diaBtn.textContent = 'စိန် / UC ပေး';
      diaBtn.onclick = () => openGiftModal(getActiveStudioId(), 'diamond');
      wrap.insertBefore(diaBtn, giftBtn.nextSibling);

      const rptBtn = document.createElement('button');
      rptBtn.type = 'button'; rptBtn.id = 'tsBtnLiveRpt'; rptBtn.className = 'ts-btn ts-btn-sm';
      rptBtn.textContent = 'တိုင်ကြား';
      rptBtn.onclick = () => S.openReportModal({ targetId: getActiveStudioId() });
      wrap.appendChild(rptBtn);

      try {
        const cfg = await (await fetch(api(`/api/suite/public-config?studioId=${encodeURIComponent(getActiveStudioId())}`), { cache: 'no-store' })).json();
        if (cfg?.diamondEnabled) {
          diaBtn.style.display = 'inline-flex';
          diaBtn.textContent = `${cfg.diamondGame} စိန် / UC`;
        }
      } catch (_) {}
    }

    // Real-time Gift Banner + AI TTS Voice on Viewer Screen
    if (typeof io === 'function' && !window._tsLiveSock) {
      window._tsLiveSock = true;
      try {
        const sock = io(API_BASE || undefined);
        sock.on('suite:live-gift', (g) => {
          if (!g) return;
          S.playCinematicGiftEffect(g);
          speakGiftVoice(g.ttsText);
        });
        sock.on('suite:live-heart', (h) => {
          if (!h) return;
          S.spawnYouTubeHearts(Math.min(5, Number(h.count || 1)), false);
        });
      } catch (_) {}
    }

    // Mount YouTube-style Creator Videos INSIDE existing #paneHighlights (no duplicate section!)
    const hlPane = document.getElementById('paneHighlights');
    if (hlPane && !document.getElementById('tsYtCreatorWrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'tsYtCreatorWrap';
      wrap.style.cssText = 'margin:14px 0;';
      wrap.innerHTML = `<div id="tsYtGrid" class="ts-yt-grid"></div>`;
      hlPane.prepend(wrap);
      loadYoutubeHighlights();
    }
  }

  async function loadYoutubeHighlights() {
    const grid = document.getElementById('tsYtGrid');
    if (!grid) return;
    try {
      const d = await (await fetch(api('/api/suite/videos'), { headers: authHdr(), credentials: 'include', cache: 'no-store' })).json();
      const vids = d?.videos || [];
      if (!vids.length) { grid.innerHTML = ''; return; }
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
          fetch(api(`/api/suite/videos/${encodeURIComponent(vid)}/interact`), { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify({ action: 'view' }) })
            .then((r) => r.json()).then((res) => { if (res.ok) card.querySelector('.yt-vw').textContent = String(res.views); }).catch(() => {});
        });
        card.querySelector('.yt-like').onclick = async (e) => {
          const r = await (await fetch(api(`/api/suite/videos/${encodeURIComponent(vid)}/interact`), { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify({ action: 'like' }) })).json();
          if (r.ok) { card.querySelector('.yt-lk').textContent = String(r.likesCount); e.currentTarget.classList.toggle('ts-btn-danger', Boolean(r.likedByMe)); }
          else toast(r.error || 'အကောင့်ဝင်ပါ', false);
        };
        card.querySelector('.yt-fol').onclick = async (e) => {
          const btn = e.currentTarget;
          const r = await (await fetch(api('/api/suite/follow'), { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify({ targetId: btn.dataset.sid }) })).json();
          if (r.ok) { btn.className = `ts-btn ts-btn-sm ${r.following ? 'ts-btn-success' : 'ts-btn-primary'} yt-fol`; btn.textContent = `${r.following ? 'စောင့်ကြည့်နေသည်' : 'စောင့်ကြည့်မည်'} (${r.followersCount})`; }
          else toast(r.error || 'အကောင့်ဝင်ပါ', false);
        };
        card.querySelector('.yt-rpt').onclick = (e) => S.openReportModal({ targetId: e.currentTarget.dataset.sid, targetName: e.currentTarget.dataset.sn });
      });
    } catch (_) {}
  }

  // 5. UPGRADE PROFILE PAGE IN PLACE (HERO BLUE MARK ONLY WHEN VERIFIED + SOCIAL STATS + DEVICES)
  async function mountProfilePageFeatures() {
    if (!p.includes('profile')) return;
    try {
      const d = await (await fetch(api('/api/suite/shop/me'), { headers: authHdr(), credentials: 'include', cache: 'no-store' })).json();
      if (!d?.ok) return;
      if (d.hasPassword === false && sessionStorage.getItem('ts_pw_prompted_shop') !== '1') {
        sessionStorage.setItem('ts_pw_prompted_shop', '1');
        setTimeout(() => S.openSetPasswordModal({ required: false }), 900);
      }

      // Replace #profHeroVerPill: NEVER show version! ONLY show verified Blue Mark if approved!
      const vp = document.getElementById('profHeroVerPill');
      if (vp) {
        if (d.verified) {
          vp.dataset.tsBmMode = 'verified';
          vp.className = 'ts-hero-bm-badge';
          vp.style.display = 'inline-flex';
          vp.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="#38BDF8"><path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.1 3.2 1.1 3.2-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.1-3.2-1.1-3.2 3-1.7.9-3.3 3.4.5L12 2zm-1.2 13.4l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z"/></svg><span>Verified</span>';
        } else if (d.blueMarkPending) {
          vp.dataset.tsBmMode = 'pending';
          vp.className = 'ts-hero-bm-badge pending';
          vp.style.display = 'inline-flex';
          vp.textContent = 'Blue Mark စစ်ဆေးနေဆဲ';
        } else {
          delete vp.dataset.tsBmMode;
          vp.style.display = 'none';
          vp.textContent = '';
        }
      }

      // Update EXISTING Blue Mark row subtitle & pill (NO duplicate card!)
      const bmSub = document.getElementById('subBlueMarkVal');
      if (bmSub) bmSub.textContent = d.verified ? 'တရားဝင် Blue Mark သက်တမ်းရှိနေပါသည် ✓' : '၁ လ အခမဲ့ အစမ်းသုံး • တကယ့်မျက်နှာစကန်စနစ်';
      const idEl = document.querySelector('#profUserId, [id*="UserId"], .prof-id-badge')
        || Array.from(document.querySelectorAll('span, small, div')).find((el) => el.children.length === 0 && /TV-\d{5,}/i.test(el.textContent || ''));
      if (idEl && d.userId) S.attachIdCopyButton(idEl, d.userId);
      const avBox = document.querySelector('#profAvatarWrap, .prof-avatar-wrap, .profile-avatar-box')
        || document.querySelector('#profAvatarImg, img[id*="Avatar"]')?.parentElement;
      if (avBox) S.attachAvatarCameraBadge(avBox);
      document.querySelectorAll('input[placeholder*="ဥပမာ"]').forEach((inp) => {
        inp.placeholder = inp.placeholder.replace(/ဥပမာ\s*\d+/g, '').trim() || 'ထည့်သွင်းပါ';
      });
      const bmPill = document.getElementById('profBlueMarkPill');
      if (bmPill) {
        if (d.verified) {
          bmPill.className = 'ts-pill ts-pill-green';
          bmPill.textContent = 'Verified';
        } else if (d.blueMarkPending) {
          bmPill.className = 'ts-pill ts-pill-gold';
          bmPill.textContent = 'စစ်ဆေးနေဆဲ';
        } else {
          bmPill.className = 'ts-gold-free-pill';
          bmPill.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 14.3 7 17.2l1.2-5.6L4 7.8l5.6-.6L12 2z"/></svg><span>1 လ အခမဲ့</span>';
        }
      }

      // Insert Social Stats Bar + Ban Notice + Devices cleanly (NO duplicate Blue Mark card!)
      // Clean up any old injected nodes
      document.getElementById('tsUserSuiteCard')?.remove();
      document.getElementById('tsUserTopStats')?.remove();
      document.getElementById('tsUserBottomDevices')?.remove();

      // Find the Account & Settings outer container so we NEVER inject inside the Hero flex row!
      const settingsAnchor = document.getElementById('openBlueMarkBtn')?.closest('section, .settings-card, .settings-group, .profile-menu, .card, div[class*="setting"]')
        || document.getElementById('openBlueMarkBtn')?.parentElement;
      const pageMain = settingsAnchor?.parentElement || document.querySelector('main, .profile-wrap, .container') || document.body;

      // A) TOP BLOCK (Full-width BELOW Hero Card, ABOVE Account & Settings): Ban Notice + 4 Social Stats + Premium Blue Mark 1-Month Free Card
      const topBox = document.createElement('section');
      topBox.id = 'tsUserTopStats';
      topBox.style.cssText = 'width:100%;max-width:680px;margin:12px auto;padding:0 12px;box-sizing:border-box;';
      topBox.innerHTML = `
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
`;

      if (settingsAnchor && settingsAnchor.parentElement === pageMain) pageMain.insertBefore(topBox, settingsAnchor);
      else pageMain.prepend(topBox);

      topBox.querySelector('#tsProfAppealBtn')?.addEventListener('click', () => S.openAppealModal(d.userId));
      topBox.querySelector('#tsShopBmTrialBtn')?.addEventListener('click', () => S.openBlueMarkWizard());

      // B) BOTTOM BLOCK: Clean Clickable Row -> Opens Dedicated Logged-in Devices Screen!
      const botBox = document.createElement('section');
      botBox.id = 'tsUserBottomDevices';
      botBox.style.cssText = 'width:100%;max-width:680px;margin:12px auto 28px;padding:0 12px;box-sizing:border-box;';
      botBox.innerHTML = `
        <button type="button" id="tsShopOpenDevScreen" class="ts-dev-row-btn">
          <span class="ts-ico-box ${d.twoDeviceWarning ? 'red' : 'green'}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg></span>
          <span style="flex:1;min-width:0;">
            <strong style="display:block;font-size:13.5px;color:#FFFFFF;">${esc(S.tr('devicesTitle'))}</strong>
            <small style="display:block;font-size:11.5px;color:${d.twoDeviceWarning ? '#FCA5A5' : '#94A3B8'};margin-top:2px;">${esc(d.twoDeviceWarning ? S.tr('devicesSubWarn') : S.tr('devicesSubOk'))}</small>
          </span>
          <span class="ts-pill ${d.twoDeviceWarning ? 'ts-pill-red' : 'ts-pill-green'}">${d.activeDeviceCount || (d.devices || []).length}</span>
          <span style="color:#64748B;font-size:18px;font-weight:800;">›</span>
        </button>
        ${(d.reports || []).length ? `<div class="ts-card" style="margin-top:10px;">
          <strong style="font-size:13.5px;display:block;margin-bottom:6px;">တိုင်ကြားမှုနှင့် အစီရင်ခံစာ (${d.reports.length})</strong>
          ${d.reports.slice(0, 6).map((r) => `<div style="padding:7px 9px;margin-bottom:5px;border-radius:9px;background:#070C17;font-size:12px;">
            <strong>[${esc(r.category)}]</strong> ${esc(r.targetName)} ${S.statusBadge(r.status)}
            <div style="color:#CBD5E1;margin-top:2px;">${esc(r.reason)}</div>
            ${r.adminAction ? `<div style="color:#FDE047;margin-top:2px;">အရေးယူမှု: ${esc(r.adminAction)}</div>` : ''}
          </div>`).join('')}
        </div>` : ''}`;
      pageMain.appendChild(botBox);
      botBox.querySelector('#tsShopOpenDevScreen').onclick = () => {
        S.openDevicesModal(d.devices || [], Boolean(d.twoDeviceWarning), () => location.reload());
      };
    } catch (_) {}
  }

  // 6. WALLET PAGE (BANK CASHOUT FROM TIVO SHOP WALLET)
  async function mountWalletBankCashout() {
    if (!p.includes('wallet') || document.getElementById('tsWalletWdCard')) return;
    const host = document.querySelector('main, .wallet-wrap, .container') || document.body;
    let selectedBank = 'KBZPay';
    const FEE_PCT = 5;

    const card = document.createElement('section');
    card.id = 'tsWalletWdCard';
    card.className = 'ts-card';
    card.style.cssText = 'max-width:680px;margin:14px auto;padding:16px;';
    card.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <div>
          <strong style="font-size:15.5px;display:block;color:#FFFFFF;">ဘဏ်သို့ ငွေထုတ်ယူရန် (Bank Cashout)</strong>
          <small style="color:#94A3B8;font-size:11.5px;">လက်ခံမည့် ဘဏ်ရွေးချယ်၍ အချက်အလက်အမှန် ဖြည့်သွင်းပါ</small>
        </div>
        <span class="ts-pill ts-pill-green">ဝန်ဆောင်ခ ${FEE_PCT}%</span>
      </div>
      <label class="ts-lbl">လက်ခံမည့် ဘဏ်ရွေးချယ်ပါ *</label>
      ${S.renderBankPicker(selectedBank, 'tsShopWdBanks')}
      <label class="ts-lbl">ထုတ်ယူမည့် ပမာဏ (MMK) *</label>
      <div class="ts-amt-chips">
        ${[10000, 30000, 50000, 100000, 300000].map((v) => `<button type="button" class="ts-amt-chip" data-amt="${v}">${v.toLocaleString()} K</button>`).join('')}
      </div>
      <input id="tsWdAmt" type="number" class="ts-input" placeholder="အနည်းဆုံး 10,000 MMK"/>
      <div class="ts-fee-box" id="tsShopFeeBox">
        <div><small>ထုတ်ယူငွေ</small><strong id="tsFeeGross">0 K</strong></div>
        <div><small>ဝန်ဆောင်ခ (${FEE_PCT}%)</small><strong id="tsFeeCut" style="color:#FBBF24;">0 K</strong></div>
        <div class="net"><small>အမှန်တကယ်ရမည်</small><strong id="tsFeeNet">0 K</strong></div>
      </div>
      <div class="ts-grid-2">
        <div><label class="ts-lbl">ဘဏ်အကောင့်ပိုင်ရှင် အမည် *</label><input id="tsWdName" class="ts-input" placeholder="အကောင့်ပိုင်ရှင် အမည်"/></div>
        <div><label class="ts-lbl">ဖုန်း / ဘဏ်အကောင့်နံပါတ် *</label><input id="tsWdNum" class="ts-input" placeholder="09xxxxxxxxx"/></div>
      </div>
      <button type="button" id="tsWdGo" class="ts-btn ts-btn-success ts-btn-block" style="margin-top:12px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
      <div id="tsWdHist" style="margin-top:10px;font-size:12px;"></div>`;
    host.appendChild(card);

    S.wireBankPicker(card, 'tsShopWdBanks', (bk) => { selectedBank = bk; });
    const amtInp = card.querySelector('#tsWdAmt');
    const syncFee = () => {
      const a = Math.max(0, Number(amtInp.value || 0));
      const cut = Math.round(a * (FEE_PCT / 100));
      const net = Math.max(0, a - cut);
      card.querySelector('#tsFeeGross').textContent = `${a.toLocaleString()} K`;
      card.querySelector('#tsFeeCut').textContent = `${cut.toLocaleString()} K`;
      card.querySelector('#tsFeeNet').textContent = `${net.toLocaleString()} K`;
    };
    amtInp.addEventListener('input', syncFee);
    card.querySelectorAll('.ts-amt-chip').forEach((ch) => {
      ch.onclick = () => {
        card.querySelectorAll('.ts-amt-chip').forEach((x) => x.classList.toggle('active', x === ch));
        amtInp.value = ch.dataset.amt;
        syncFee();
      };
    });

    card.querySelector('#tsWdGo').onclick = async () => {
      const amountMmk = Number(amtInp.value || 0);
      const accountName = card.querySelector('#tsWdName').value.trim();
      const accountNumber = card.querySelector('#tsWdNum').value.trim();
      if (amountMmk < 10000) return toast('အနည်းဆုံး 10,000 MMK ထည့်သွင်းပါ', 'error');
      if (!accountName || !accountNumber) return toast('ဘဏ်အကောင့်ပိုင်ရှင် အမည်နှင့် နံပါတ် အပြည့်အစုံ ထည့်ပါ', 'error');
      const btn = card.querySelector('#tsWdGo'); btn.disabled = true;
      try {
        const r = await (await fetch(api('/api/suite/wallet/withdraw'), {
          method: 'POST', headers: authHdr(), credentials: 'include',
          body: JSON.stringify({ amountMmk, bankName: selectedBank, accountName, accountNumber }),
        })).json();
        toast(r.ok ? (r.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ') : (r.error || 'မအောင်မြင်ပါ'), r.ok ? 'success' : 'error');
        if (r.ok) { amtInp.value = ''; syncFee(); setTimeout(() => location.reload(), 900); }
        else btn.disabled = false;
      } catch (_) { toast('ချိတ်ဆက်မှု အမှား', 'error'); btn.disabled = false; }
    };
  }

  window.addEventListener('tivo:bluemark-updated', () => { document.getElementById('tsUserSuiteCard')?.remove(); mountProfilePageFeatures(); });

  
  function applyShopLanguage() {
    const t = S.tr;
    document.querySelectorAll('nav a, nav button, .bottom-nav a, .bottom-nav button').forEach((el) => {
      const href = String(el.getAttribute('href') || '').toLowerCase();
      const spEl = el.querySelector('span:not(.badge):not([class*="badge"]):not([class*="fest"])') || el;
      if (href === '/' || href.includes('index')) spEl.textContent = t('shopNavStore');
      else if (href.includes('wallet')) spEl.textContent = t('shopNavWallet');
      else if (href.includes('live')) spEl.textContent = t('shopNavLive');
      else if (href.includes('arena')) spEl.textContent = t('shopNavArena');
      else if (href.includes('profile')) spEl.textContent = t('shopNavProfile');
    });
    if (p.includes('profile')) {
      const sLbls = document.querySelectorAll('#tsUserTopStats .ts-social-box small');
      if (sLbls.length >= 4) {
        sLbls[0].textContent = t('shopStatFollowing');
        sLbls[1].textContent = t('shopStatFollowers');
        sLbls[2].textContent = t('shopStatLikes');
        sLbls[3].textContent = t('shopStatVideos');
      }
      const rowKeyMap = [
        ['#openEditProfBtn', 'shopRowEdit'],
        ['#openAppearanceBtn', 'shopRowTheme'],
        ['#openLangBtn', 'shopRowLang'],
        ['#openNotifBtn', 'shopRowNotif'],
        ['#openChangePwBtn', 'shopRowPw'],
        ['#openAppUpdateBtn', 'shopRowUpd'],
        ['#openApkInstallBtn', 'shopRowApk'],
        ['#openBlueMarkBtn', 'shopRowBm'],
        ['#openAboutBtn', 'shopRowAbout'],
      ];
      rowKeyMap.forEach(([sel, k]) => {
        const el = document.querySelector(sel);
        if (!el) return;
        const strong = el.querySelector('strong, .row-title, .menu-title');
        if (strong) strong.textContent = t(k);
      });
      const devBtn = document.getElementById('tsShopOpenDevScreen');
      if (devBtn) {
        const stEl = devBtn.querySelector('strong');
        if (stEl) stEl.textContent = t('devicesTitle');
      }
    }
  }

  function mountShopMinimalAuth() {
    if (!p.includes('auth') || document.getElementById('tsMinShopAuth')) return;
    document.body.classList.add('ts-auth-clean-body');
    // Wrap ALL existing native body elements into one single bridge container so ZERO old login UI peeks above Minimal Login!
    const nativeBox = document.createElement('div');
    nativeBox.id = 'tsShopNativeAuthWrap';
    const keepNodes = new Set(['SCRIPT', 'STYLE', 'LINK']);
    Array.from(document.body.children).forEach((ch) => {
      if (keepNodes.has(ch.tagName) || ch.id === 'tsSeasonCanvas' || ch.classList.contains('ts-toast')) return;
      nativeBox.appendChild(ch);
    });
    document.body.prepend(nativeBox);
    S.mountMinimalAuthScreen({ platform: 'shop', nativeRoot: nativeBox, mountParent: document.body });
  }

  document.addEventListener('click', (e) => {
    const langOpt = e.target.closest('[data-lang], .lang-opt, #langModal button');
    if (langOpt) {
      const dl = langOpt.getAttribute('data-lang');
      if (dl) setTimeout(() => S.setLang(dl), 60);
      else setTimeout(applyShopLanguage, 180);
    }
  }, true);
  window.addEventListener('tivo:lang-changed', () => { applyShopLanguage(); S.applyFullSiteLanguage(document.body); });

  function boot() {
    mountShopMinimalAuth();
    applyShopLanguage();
    cleanShopDom();
    mountLivePageFeatures();
    mountProfilePageFeatures();
    mountWalletBankCashout();
    if (!p.includes('auth') && !p.includes('live')) setTimeout(() => S.openOnboardingTour(false), 1600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { mountShopMinimalAuth(); setTimeout(boot, 220); setTimeout(cleanShopDom, 1000); });
  else { mountShopMinimalAuth(); setTimeout(boot, 220); setTimeout(cleanShopDom, 1000); }
})();
