(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V52;
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const getToken = () => localStorage.getItem('tivo_studio_token') || localStorage.getItem('studio_token') || '';
  const authHdr = () => { const tk = getToken(); return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` } : { 'Content-Type': 'application/json' }; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const toast = (m, ok = true) => V?.toast ? V.toast(m, ok) : null;

  try { window.checkStudioUpdate = () => {}; window.openStudioUpdateModal = () => {}; window.checkAppUpdate = () => {}; } catch (_) {}

  function preventBlankScreen() {
    const shell = document.getElementById('stAppShell'), gate = document.getElementById('stAuthGate');
    const blocked = document.getElementById('stBlockedScreen'), p2 = document.getElementById('stPhone2Pane');
    const isVis = (el) => el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
    if (isVis(shell) || isVis(gate) || isVis(blocked) || isVis(p2)) return;
    if (getToken() && shell) { shell.classList.remove('hidden'); shell.style.display = 'block'; }
    else if (gate) { gate.classList.remove('hidden'); gate.style.display = 'block'; }
    else if (shell) { shell.classList.remove('hidden'); shell.style.display = 'block'; }
  }

  const PRESETS = {
    '480p':    { label: '480p  1.2 Mbps',    fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p  2.5 Mbps',    fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p  4.5 Mbps',   fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60  6.0 Mbps', fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let finData = null, micMuted = false, liveSec = 0, liveTick = null;
  const activeMediaTracks = new Set();

  if (navigator.mediaDevices?.getUserMedia) {
    const origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await origGum(constraints);
      stream.getAudioTracks().forEach((tr) => { tr.enabled = !micMuted; activeMediaTracks.add(tr); });
      return stream;
    };
  }

  const origOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = PRESETS[activeQ] || PRESETS['720p'];
      this.getSenders().forEach((s) => {
        if (s.track?.kind === 'video' && s.getParameters && s.setParameters) {
          const p = s.getParameters() || {};
          if (!Array.isArray(p.encodings) || !p.encodings.length) p.encodings = [{}];
          p.encodings[0].maxBitrate = q.bitrate; p.encodings[0].maxFramerate = q.fps;
          s.setParameters(p).catch(() => {});
        }
      });
    } catch (_) {}
    return origOffer.apply(this, args);
  };

  const fmtHMS = (s) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');

  // FULL 8-LANGUAGE STUDIO UI DICTIONARY (Nav + Profile + Creator Hub)
  const ST_I18N = {
    my: { broadcast: 'တိုက်ရိုက်', sources: 'ရင်းမြစ်', match: 'ပြိုင်ပွဲ', profile: 'ပရိုဖိုင်', ex: 'လက်ဆောင်လဲလှယ် & ဘဏ်ငွေထုတ်', vid: 'Videos & Highlights စီမံရန်', fol: 'Followers & Follow Back', lk: 'TIVO SHOP အကောင့် ချိတ်ဆက်မှု', bm: 'တရားဝင် Blue Mark လျှောက်ထားရန်', ep: 'ပရိုဖိုင်နှင့် Bio ပြင်ဆင်ရန်', lg: 'ဘာသာစကား (Language)', upd: 'အပ်ဒိတ်စစ်ဆေးရန် (Admin Update)', pw: 'စကားဝှက် ပြောင်းလဲရန်', out: 'အကောင့်မှ ထွက်မည်' },
    en: { broadcast: 'Live',     sources: 'Sources', match: 'Match',   profile: 'Profile', ex: 'Gift Exchange & Bank Cashout', vid: 'Videos & Highlights', fol: 'Followers & Follow Back', lk: 'TIVO SHOP Account Link', bm: 'Blue Mark Verification', ep: 'Edit Profile & Bio', lg: 'Language', upd: 'App Update (Admin Controlled)', pw: 'Change Password', out: 'Sign Out' },
    th: { broadcast: 'ไลฟ์',     sources: 'แหล่งภาพ', match: 'แมตช์',   profile: 'โปรไฟล์', ex: 'แลกของขวัญและถอนเข้าธนาคาร', vid: 'วิดีโอและไฮไลท์', fol: 'ผู้ติดตามและติดตามกลับ', lk: 'เชื่อมต่อบัญชี TIVO SHOP', bm: 'ยืนยันตัวตน Blue Mark', ep: 'แก้ไขโปรไฟล์และข้อมูล', lg: 'ภาษา (Language)', upd: 'ตรวจสอบอัปเดตแอป', pw: 'เปลี่ยนรหัสผ่าน', out: 'ออกจากระบบ' },
    zh: { broadcast: '直播',     sources: '画面源',   match: '赛事',     profile: '我的',    ex: '礼物兑换与银行提现', vid: '视频与精彩集锦', fol: '粉丝与互关', lk: '绑定 TIVO SHOP 账号', bm: '官方蓝标认证', ep: '编辑资料与简介', lg: '语言设置', upd: '检查应用更新', pw: '修改密码', out: '退出登录' },
    id: { broadcast: 'Live',     sources: 'Sumber',  match: 'Laga',    profile: 'Profil',  ex: 'Tukar Hadiah & Tarik Bank', vid: 'Video & Sorotan', fol: 'Pengikut & Ikuti Balik', lk: 'Tautkan Akun TIVO SHOP', bm: 'Verifikasi Blue Mark', ep: 'Edit Profil & Bio', lg: 'Bahasa', upd: 'Cek Pembaruan Aplikasi', pw: 'Ubah Kata Sandi', out: 'Keluar' },
    vi: { broadcast: 'Trực tiếp', sources: 'Nguồn',   match: 'Trận đấu', profile: 'Hồ sơ',  ex: 'Đổi quà & Rút ngân hàng', vid: 'Video & Highlight', fol: 'Người theo dõi', lk: 'Liên kết TIVO SHOP', bm: 'Xác minh Blue Mark', ep: 'Sửa hồ sơ & Giới thiệu', lg: 'Ngôn ngữ', upd: 'Kiểm tra cập nhật', pw: 'Đổi mật khẩu', out: 'Đăng xuất' },
    ja: { broadcast: 'ライブ',   sources: 'ソース',   match: 'マッチ',   profile: 'プロフィール', ex: 'ギフト交換・銀行出金', vid: '動画・ハイライト', fol: 'フォロワー管理', lk: 'TIVO SHOP アカウント連携', bm: 'ブルーマーク認証', ep: 'プロフィール編集', lg: '言語設定', upd: 'アップデート確認', pw: 'パスワード変更', out: 'ログアウト' },
    ko: { broadcast: '라이브',   sources: '소스',     match: '매치',     profile: '프로필',  ex: '선물 환전 및 은행 출금', vid: '동영상 및 하이라이트', fol: '팔로워 관리', lk: 'TIVO SHOP 계정 연결', bm: '블루마크 인증', ep: '프로필 편집', lg: '언어 설정', upd: '업데이트 확인', pw: '비밀번호 변경', out: '로그아웃' },
  };

  function applyStudioI18n(codeOverride) {
    const code = codeOverride || V?.getLang?.() || 'my';
    const d = ST_I18N[code] || ST_I18N.en;
    document.querySelectorAll('.st-bottom-nav [data-st-nav], .st-pc-nav [data-st-nav]').forEach((btn) => {
      const k = btn.getAttribute('data-st-nav');
      const sp = btn.querySelector('span') || btn;
      if (d[k]) sp.textContent = d[k];
    });
    const setT = (id, txt) => { const el = document.querySelector(`#${id} strong`); if (el && txt) el.textContent = txt; };
    setT('opt1RowEx', d.ex); setT('opt1RowVid', d.vid); setT('opt1RowFol', d.fol); setT('opt1RowLk', d.lk);
    setT('stOpenBlueMarkBtn', d.bm); setT('stOpenEditProfBtn', d.ep); setT('stOpenLangBtn', d.lg);
    setT('opt1RowUpd', d.upd); setT('stOpenPwBtn', d.pw); setT('stSignOutBtn', d.out);
  }

  function enforceActiveTab(tabName) {
    const screens = Array.from(document.querySelectorAll('.st-screen'));
    const targetId = tabName ? `stScreen-${tabName}` : null;
    let active = targetId ? document.getElementById(targetId) : screens.find((s) => s.classList.contains('active'));
    if (!active && screens.length) active = document.getElementById('stScreen-broadcast') || screens[0];
    screens.forEach((s) => {
      const on = s === active; s.classList.toggle('active', on);
      if (on) s.style.removeProperty('display'); else s.style.setProperty('display', 'none', 'important');
    });
    const activeKey = active ? active.id.replace('stScreen-', '') : 'broadcast';
    document.querySelectorAll('.st-bottom-nav [data-st-nav], .st-pc-nav [data-st-nav]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-st-nav') === activeKey);
    });
  }

  function paintStatsAndLabels() {
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    set('stStatLives',     Number(finData?.totalVideoHearts || 0));
    set('stStatFollowers', Number(finData?.followersCount || 0));
    set('stStatBlue',      Number(finData?.followingCount || 0));
    set('stStatVer',       Number(finData?.videosCount || 0));
    const langLbl = document.getElementById('stLangSubLbl');
    if (langLbl && V?.getLangLabel) langLbl.textContent = `${V.getLangLabel(V.getLang())} • 8 Languages`;
    const bmLbl = document.getElementById('stBmSubLbl');
    if (bmLbl) bmLbl.textContent = '1-Month Free Trial • Face Scan (Zero-ID)';
    const emailEl = document.getElementById('stProfEmailLbl');
    if (emailEl && finData?.linkedShopAccount) emailEl.textContent = `Linked: ${finData.linkedShopAccount.userId}`;
    const lkSub = document.getElementById('opt1ProfLkSub');
    if (lkSub) lkSub.textContent = finData?.linkedShopAccount ? `Connected: ${finData.linkedShopAccount.userId}` : 'Link your TIVO SHOP account';
    const exSub = document.getElementById('opt1ProfExSub');
    if (exSub) exSub.textContent = `${Number(finData?.giftBalance?.availableMmk || 0).toLocaleString()} MMK • Wallet -> KBZPay / WavePay`;
  }

  async function refreshStudioData() {
    if (!getToken()) return;
    try {
      const d = await (await fetch(api('/api/v52/studio/finance'), { headers: authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        finData = d;
        const amtTxt = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
        const shopTxt = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'Link SHOP';
        const shopCls = `st-chip ${d.linkedShopAccount ? 'shop-ok' : 'shop-no'}`;
        ['opt1GiftBal', 'opt1PcGiftBal'].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = amtTxt; });
        ['opt1ShopPill', 'opt1PcShopPill'].forEach((id) => { const el = document.getElementById(id); if (el) { el.textContent = shopTxt; el.className = id === 'opt1PcShopPill' ? `${shopCls} st-pc-only-pill` : `${shopCls} st-mob-only`; } });
        paintStatsAndLabels();
      }
      const bm = await (await fetch(api('/api/v52/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json();
      const ban = document.getElementById('opt1BmBanner');
      if (ban && bm?.ok && (bm.verified || bm.hasPending || bm.promoBannerEnabled === false)) ban.style.display = 'none';
    } catch (_) {}
  }

  function openLinkShopModal() {
    document.getElementById('opt1LinkModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'opt1LinkModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="font-size:15.5px;">TIVO SHOP Account Link</strong><button type="button" id="opt1LkX" class="v52-btn v52-btn-sm">✕</button></div>
      <div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live လွှင့်ရန်နှင့် လက်ဆောင်/View/Like ဝင်ငွေများကို TIVO SHOP Wallet ထဲ လွှဲပြောင်းထုတ်ယူရန် သင့် TIVO SHOP အကောင့် (TV-ID သို့ Email) ကို ချိတ်ဆက်ပါ။</div>
      <label class="v52-lbl">TIVO SHOP TV-ID သို့မဟုတ် Email *</label><input id="opt1LkInp" class="v52-input" placeholder="TV-123456 သို့ you@gmail.com"/>
      <button type="button" id="opt1LkGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#opt1LkX').onclick = () => ov.remove();
    ov.querySelector('#opt1LkGo').onclick = async () => {
      const d = await (await fetch(api('/api/v52/studio/link-shop'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ shopIdentifier: ov.querySelector('#opt1LkInp').value.trim() }) })).json();
      if (d.ok) { toast(d.message || 'ချိတ်ဆက်ပြီးပါပြီ'); ov.remove(); refreshStudioData(); } else toast(d.error || 'Error', false);
    };
  }

  async function openCreatorHub(initialTab = 'exchange') {
    await refreshStudioData();
    const gb = finData?.giftBalance || { availableMmk: 0, giftEarnedMmk: 0, viewLikeEarnedMmk: 0 };
    const shopAcc = finData?.linkedShopAccount || null;
    const perm = finData?.permissions || { giftExchangeRatePercent: 90, withdrawMinMmk: 10000, withdrawFeePercent: 5, rewardMmkPer1kViews: 1500, rewardMmkPer100Likes: 500 };
    const cfg = finData?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const exList = finData?.exchanges || [], wdList = finData?.withdrawals || [], blocked = finData?.blockedViewers || [];
    let tab = initialTab, vidB64 = '', thB64 = '';

    document.getElementById('opt1HubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'opt1HubModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><strong style="font-size:15.5px;">TIVO STUDIO Creator Hub</strong><button type="button" id="opt1HbX" class="v52-btn v52-btn-sm">✕</button></div>
      <div class="v52-tab-row v63-scroll-tabs">
        <button type="button" class="v52-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">လက်ဆောင်→SHOP</button>
        <button type="button" class="v52-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="v52-tab-btn ${tab === 'videos' ? 'active' : ''}" data-ht="videos">Videos</button>
        <button type="button" class="v52-tab-btn ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="v52-tab-btn ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID/Block</button>
      </div>
      <div id="opt1HbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#opt1HbX').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#opt1HbBody');
      if (tab === 'exchange') {
        b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">လဲနိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Gift + View/Like</small><strong style="display:block;color:#38BDF8;">${Number(gb.giftEarnedMmk || 0).toLocaleString()} + ${Number(gb.viewLikeEarnedMmk || 0).toLocaleString()}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        ${!shopAcc ? '<div class="v52-card" style="font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="opt1NeedLk" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:6px;">TIVO SHOP ချိတ်ဆက်မည်</button></div>' : ''}
        <input id="opt1ExAmt" type="number" class="v52-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="opt1ExGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">TIVO SHOP Wallet ထဲ ပြောင်းလွှဲမည် (${perm.giftExchangeRatePercent ?? 90}%)</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;">${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K</span><strong>${esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#opt1NeedLk')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#opt1ExGo').onclick = async () => { const d = await (await fetch(api('/api/v52/studio/exchange-to-shop'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#opt1ExAmt').value || 0), shopUserId: shopAcc?.userId || '' }) })).json(); if (d.ok) { toast(d.message || 'ပြောင်းလွှဲပြီးပါပြီ'); openCreatorHub('exchange'); } else toast(d.error || 'Error', false); };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;"><strong>TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) → ကိုယ်ပိုင်ဘဏ် ထုတ်ယူခြင်း</strong><br/>အနည်းဆုံး ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${perm.withdrawFeePercent ?? 5}%</div>
          <input id="opt1WdA" type="number" class="v52-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <select id="opt1WdB" class="v52-select" style="margin-top:7px;"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
          <input id="opt1WdN" class="v52-input" style="margin-top:7px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="opt1WdNo" class="v52-input" style="margin-top:7px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="opt1WdGo" class="v52-btn v52-btn-success v52-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${esc(w.bankName)} (${esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#opt1WdGo').onclick = async () => { const d = await (await fetch(api('/api/v52/wallet/withdraw'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#opt1WdA').value || 0), bankName: b.querySelector('#opt1WdB').value, accountName: b.querySelector('#opt1WdN').value.trim(), accountNumber: b.querySelector('#opt1WdNo').value.trim() }) })).json(); if (d.ok) { toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openCreatorHub('withdraw'); } else toast(d.error || 'Error', false); };
      } else if (tab === 'videos') {
        b.innerHTML = `<select id="opt1Vk" class="v52-select"><option value="highlight">Live Highlight</option><option value="video">YouTube Style Video</option></select>
          <label class="v52-lbl">ခေါင်းစဉ် *</label><input id="opt1Vt" class="v52-input" placeholder="MLBB Match Highlight..."/>
          <label class="v52-lbl">ဂိမ်း</label><input id="opt1Vg" class="v52-input" value="MLBB"/>
          <label class="v52-lbl">Video ဖိုင် (MP4/WebM) *</label><input id="opt1Vf" type="file" accept="video/mp4,video/webm" class="v52-input"/>
          <label class="v52-lbl">Thumbnail ပုံ (Optional)</label><input id="opt1Vth" type="file" accept="image/*" class="v52-input"/>
          <button type="button" id="opt1Vup" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">Highlight / Video တင်မည်</button>
          <div id="opt1MyVids" style="margin-top:10px;font-size:12px;"></div>`;
        b.querySelector('#opt1Vf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#opt1Vth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#opt1Vup').onclick = async () => {
          const btn = b.querySelector('#opt1Vup'); btn.disabled = true; btn.textContent = 'Upload တင်နေသည်...';
          try { const d = await (await fetch(api('/api/v52/studio/videos'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ kind: b.querySelector('#opt1Vk').value, title: b.querySelector('#opt1Vt').value.trim(), game: b.querySelector('#opt1Vg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json(); if (d.ok) { toast('Highlight / Video တင်ပြီးပါပြီ'); vidB64 = ''; thB64 = ''; refreshStudioData(); draw(); } else toast(d.error || 'Error', false); }
          finally { btn.disabled = false; btn.textContent = 'Highlight / Video တင်မည်'; }
        };
        try {
          const vd = await (await fetch(api('/api/v52/videos'), { headers: authHdr(), cache: 'no-store' })).json();
          const list = vd.videos || [];
          b.querySelector('#opt1MyVids').innerHTML = list.length ? `<strong>တင်ထားသော Video များ (${list.length})</strong>` + list.slice(0, 8).map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${esc(v.title)} • ${v.views || 0} views • ${v.likesCount || 0} hearts</span><button type="button" class="v52-btn v52-btn-sm v52-btn-danger opt1-vdel" data-id="${esc(v.id)}">ဖျက်</button></div>`).join('') : '';
          b.querySelectorAll('.opt1-vdel').forEach((db) => { db.onclick = async () => { await fetch(api(`/api/v52/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: authHdr() }); toast('ဖျက်ပြီးပါပြီ'); refreshStudioData(); draw(); }; });
        } catch (_) {}
      } else if (tab === 'followers') {
        try {
          const fd = await (await fetch(api('/api/v52/studio/followers'), { headers: authHdr(), cache: 'no-store' })).json();
          const list = fd.followers || [];
          b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;">
            <div><small style="color:#94A3B8;font-size:10.5px;">Hearts</small><strong style="display:block;color:#FB7185;">${fd.totalVideoHearts || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:10.5px;">Followers</small><strong style="display:block;color:#38BDF8;">${fd.followersCount || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:10.5px;">Following</small><strong style="display:block;color:#6EE7B7;">${fd.followingCount || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:10.5px;">Videos</small><strong style="display:block;color:#FACC15;">${fd.videosCount || 0}</strong></div>
          </div>
          ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${esc(f.avatar || '/assets/images/tivo-logo.png?v=630')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${esc(f.name)}</strong><small style="font-size:11px;color:#94A3B8;">${esc(f.userId)}</small></div></div><button type="button" class="v52-btn v52-btn-sm ${f.followedBack ? 'v52-btn-success' : 'v52-btn-primary'} opt1-fb" data-uid="${esc(f.userId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">လက်ရှိ Follow လုပ်ထားသူ မရှိသေးပါ။</div>'}`;
          b.querySelectorAll('.opt1-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(api('/api/v52/studio/follow-back'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ userId: fb.dataset.uid }) })).json(); if (r.ok) { toast(r.followedBack ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); refreshStudioData(); draw(); } }; });
        } catch (_) {}
      } else {
        b.innerHTML = `<div class="v52-card"><strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:6px 0;"><input type="checkbox" id="opt1GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="opt1GgGm" class="v52-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="v52-grid-2" style="margin-top:6px;"><input id="opt1GgId" class="v52-input" value="${esc(cfg.gameId || '')}" placeholder="Game ID"/><input id="opt1GgSv" class="v52-input" value="${esc(cfg.serverId || '')}" placeholder="Server ID"/></div>
          <button type="button" id="opt1GgSvBtn" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Game ID သိမ်း</button>
        </div>
        <div class="v52-card"><strong style="font-size:13px;color:#FCA5A5;">Viewer Block စီမံခန့်ခွဲမှု</strong>
          <div style="display:flex;gap:6px;margin-top:7px;"><input id="opt1BlkI" class="v52-input" placeholder="Block TV-XXXXXX"/><button type="button" id="opt1BlkB" class="v52-btn v52-btn-danger v52-btn-sm">Block</button></div>
          <div style="margin-top:7px;font-size:12px;">${blocked.map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${esc(x.userName)}</span><button type="button" class="v52-btn v52-btn-sm opt1-ub" data-u="${esc(x.userId)}">Unblock</button></div>`).join('')}</div>
        </div>`;
        b.querySelector('#opt1GgSvBtn').onclick = async () => { await fetch(api('/api/v52/studio/gift-config'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#opt1GgOn').checked, game: b.querySelector('#opt1GgGm').value, gameId: b.querySelector('#opt1GgId').value.trim(), serverId: b.querySelector('#opt1GgSv').value.trim() }) }); toast('သိမ်းပြီးပါပြီ'); };
        b.querySelector('#opt1BlkB').onclick = async () => { const u = b.querySelector('#opt1BlkI').value.trim(); if (!u) return; await fetch(api('/api/v52/studio/block-viewer'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ userId: u }) }); openCreatorHub('tools'); };
        b.querySelectorAll('.opt1-ub').forEach((ub) => { ub.onclick = async () => { await fetch(api('/api/v52/studio/block-viewer'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) }); openCreatorHub('tools'); }; });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function wireRealStudioControls() {
    preventBlankScreen(); setTimeout(preventBlankScreen, 800); setTimeout(preventBlankScreen, 2000);
    document.getElementById('v52BmPromo')?.remove();
    document.getElementById('opt1BmTryBtn')?.addEventListener('click', () => V?.openBlueMarkWizard?.());
    document.getElementById('opt1BmCloseBtn')?.addEventListener('click', () => { sessionStorage.setItem('v52_bm_promo_x_studio', '1'); const b = document.getElementById('opt1BmBanner'); if (b) b.style.display = 'none'; });
    if (sessionStorage.getItem('v52_bm_promo_x_studio') === '1') { const b = document.getElementById('opt1BmBanner'); if (b) b.style.display = 'none'; }

    const realGo = document.getElementById('stGoLiveBtn'), realStop = document.getElementById('stStopLiveBtn');
    const pcPill = document.getElementById('opt1PcLivePill'), pcTxt = document.getElementById('opt1PcLiveTxt'), monTag = document.getElementById('stLiveBadge');
    if (realGo && !realGo.dataset.v63Guard) {
      realGo.dataset.v63Guard = '1';
      realGo.addEventListener('click', (e) => {
        if (finData?.permissions?.liveStreamingEnabled === false) { e.preventDefault(); e.stopImmediatePropagation(); return toast('Live ထုတ်လွှင့်ခွင့်ကို Admin မှ ယာယီပိတ်ထားပါသည်', false); }
        if (finData && finData.permissions?.requireLinkedShopForLive !== false && !finData.linkedShopAccount) { e.preventDefault(); e.stopImmediatePropagation(); toast('Live လွှင့်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်', false); return openLinkShopModal(); }
      }, true);
    }

    const syncLiveHud = () => {
      const badgeTxt = (monTag?.textContent || '').trim().toUpperCase();
      const stopVis = realStop && getComputedStyle(realStop).display !== 'none' && !realStop.classList.contains('hidden');
      const liveNow = Boolean(stopVis || (/ON AIR|LIVE/.test(badgeTxt) && !/STANDBY|OFFLINE/.test(badgeTxt)));
      if (monTag) monTag.classList.toggle('standby', !liveNow);
      if (pcPill && pcTxt) {
        pcPill.classList.toggle('onair', liveNow);
        if (liveNow && !liveTick) { liveSec = 0; liveTick = setInterval(() => { liveSec += 1; pcTxt.textContent = `LIVE ${fmtHMS(liveSec)}`; }, 1000); }
        if (!liveNow) { clearInterval(liveTick); liveTick = null; pcTxt.textContent = 'STANDBY 00:00:00'; }
      }
    };
    if (monTag) new MutationObserver(syncLiveHud).observe(monTag, { childList: true, characterData: true, subtree: true, attributes: true });
    if (realStop) new MutationObserver(syncLiveHud).observe(realStop, { attributes: true });

    document.querySelectorAll('#opt1QBar [data-q]').forEach((b) => {
      b.classList.toggle('active', b.dataset.q === activeQ);
      b.onclick = () => {
        activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
        document.querySelectorAll('#opt1QBar [data-q]').forEach((x) => x.classList.toggle('active', x === b));
        const sp = document.getElementById('opt1PcSpec'); if (sp) sp.textContent = PRESETS[activeQ].label;
        toast(`Quality: ${PRESETS[activeQ].label}`);
      };
    });
    const dragBtn = document.getElementById('opt1DragBtn');
    if (dragBtn) dragBtn.onclick = () => { const on = document.body.classList.toggle('v52-drag-on'); dragBtn.textContent = on ? 'Drag: ON' : 'Drag: OFF'; dragBtn.classList.toggle('on', on); toast(on ? 'Canvas Overlay ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ ပုံမှန်အပေါ်/အောက် ဆွဲနိုင်ပါပြီ'); };

    document.getElementById('opt1FlipBtn')?.addEventListener('click', () => { const nf = document.getElementById('stFlipCamBtn'), np = document.getElementById('stPickCamBtn'), cp = (document.getElementById('stCamConnPill')?.textContent || ''); if (nf && /ON|ACTIVE|READY|CONNECTED|LIVE/i.test(cp)) { nf.click(); toast('Camera လှည့်ပြီးပါပြီ'); } else if (np) { np.click(); document.getElementById('opt1FlipBtn')?.classList.add('active'); } else if (nf) nf.click(); });
    document.getElementById('opt1MuteBtn')?.addEventListener('click', () => { micMuted = !micMuted; const mb = document.getElementById('opt1MuteBtn'); mb?.classList.toggle('muted', micMuted); const sp = mb?.querySelector('span'); if (sp) sp.textContent = micMuted ? 'Unmute' : 'Mute'; activeMediaTracks.forEach((tr) => { try { tr.enabled = !micMuted; } catch (_) {} }); const mc = document.getElementById('stMicAudToggle'); if (mc) { mc.checked = !micMuted; mc.dispatchEvent(new Event('change')); } toast(micMuted ? 'Mic အသံပိတ်ထားပါသည်' : 'Mic အသံဖွင့်ပြီးပါပြီ'); });
    document.getElementById('opt1ScreenBtn')?.addEventListener('click', () => { (document.getElementById('stPickScreenBtn') || document.getElementById('stQuickScreenBtn'))?.click(); document.getElementById('opt1ScreenBtn')?.classList.add('active'); });
    const monitor = document.getElementById('stMonitorShell');
    document.getElementById('stFullScreenLiveBtn')?.addEventListener('click', () => { setTimeout(() => { if (monitor && !monitor.classList.contains('is-fullscreen') && !document.fullscreenElement) monitor.requestFullscreen?.().catch(() => {}); }, 120); });

    ['opt1ShopPill', 'opt1PcShopPill'].forEach((id) => document.getElementById(id)?.addEventListener('click', openLinkShopModal));
    ['opt1GiftBtn', 'opt1PcGiftBtn'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => openCreatorHub('exchange')));
    document.getElementById('opt1SrcCam')?.addEventListener('click', () => document.getElementById('stPickCamBtn')?.click());
    document.getElementById('opt1SrcScr')?.addEventListener('click', () => document.getElementById('stPickScreenBtn')?.click());
    document.getElementById('opt1SrcDual')?.addEventListener('click', () => { enforceActiveTab('sources'); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); });
    document.getElementById('opt1SrcBlur')?.addEventListener('click', () => { const bg = document.getElementById('stCamBgModeSel'); if (bg) { bg.value = bg.value === 'blur' ? 'none' : 'blur'; bg.dispatchEvent(new Event('change')); toast(`Background: ${bg.value}`); } });
    document.getElementById('opt1MicSlider')?.addEventListener('input', (e) => { const v = Number(e.target.value || 100), pct = Math.min(100, Math.round(v / 2)); const b1 = document.getElementById('opt1MicBar1'), b2 = document.getElementById('opt1MicBar2'); if (b1) b1.style.width = `${pct}%`; if (b2) b2.style.width = `${Math.max(5, pct - 6)}%`; const o = document.getElementById('stMicAudVol'); if (o) { o.value = String(v / 100); o.dispatchEvent(new Event('input')); } });
    document.getElementById('opt1GameSlider')?.addEventListener('input', (e) => { const v = Number(e.target.value || 100), pct = Math.min(100, Math.round((v / 150) * 100)); const b1 = document.getElementById('opt1GameBar1'), b2 = document.getElementById('opt1GameBar2'); if (b1) b1.style.width = `${pct}%`; if (b2) b2.style.width = `${Math.max(5, pct - 6)}%`; const o = document.getElementById('stIntAudVol'); if (o) { o.value = String(v / 100); o.dispatchEvent(new Event('input')); } });

    const pullScores = () => { const sv = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; }; sv('opt1ScAV', document.getElementById('stScoreAVal')?.textContent || '0'); sv('opt1ScBV', document.getElementById('stScoreBVal')?.textContent || '0'); sv('opt1TeamALbl', document.getElementById('stTeamAName')?.value || 'TEAM ALPHA'); sv('opt1TeamBLbl', document.getElementById('stTeamBName')?.value || 'TEAM OMEGA'); };
    document.getElementById('opt1ScAM')?.addEventListener('click', () => { document.getElementById('stScoreAMinus')?.click(); setTimeout(pullScores, 50); });
    document.getElementById('opt1ScAP')?.addEventListener('click', () => { document.getElementById('stScoreAPlus')?.click(); setTimeout(pullScores, 50); });
    document.getElementById('opt1ScBM')?.addEventListener('click', () => { document.getElementById('stScoreBMinus')?.click(); setTimeout(pullScores, 50); });
    document.getElementById('opt1ScBP')?.addEventListener('click', () => { document.getElementById('stScoreBPlus')?.click(); setTimeout(pullScores, 50); });
    document.getElementById('opt1WinBtn')?.addEventListener('click', () => { document.getElementById('stLiveWinABtn')?.click(); toast('Winner Banner Toggled'); });
    document.getElementById('opt1SyncBtn')?.addEventListener('click', () => { document.getElementById('stSyncOverlayBtn')?.click(); pullScores(); toast('Scoreboard Synced Live'); });

    if (typeof io === 'function' && !window._opt1SockBound) {
      window._opt1SockBound = true;
      try {
        const s = io();
        s.on('live:room-gift', (g) => {
          if (!g) return; const ga = document.getElementById('opt1GiftAlert');
          if (ga) { ga.style.display = 'block'; ga.textContent = `${g.senderName} sent ${g.giftName} (+${Number(g.amountMmk || 0).toLocaleString()} MMK)`; }
          V?.speakGiftVoice?.(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
          refreshStudioData();
        });
      } catch (_) {}
    }

    // SEPARATE Profile Rows (ZERO lumped Password+Update+SignOut!)
    document.getElementById('opt1RowEx')?.addEventListener('click', () => openCreatorHub('exchange'));
    document.getElementById('opt1RowVid')?.addEventListener('click', () => openCreatorHub('videos'));
    document.getElementById('opt1RowFol')?.addEventListener('click', () => openCreatorHub('followers'));
    document.getElementById('opt1RowLk')?.addEventListener('click', openLinkShopModal);
    document.getElementById('opt1RowUpd')?.addEventListener('click', () => window.TIVO_V63?.openAdminUpdateModal('studio'));

    const bmBtn = document.getElementById('stOpenBlueMarkBtn');
    if (bmBtn && !bmBtn.dataset.opt1Bm) { bmBtn.dataset.opt1Bm = '1'; bmBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V?.openBlueMarkWizard?.(); }, true); }
    const lgBtn = document.getElementById('stOpenLangBtn');
    if (lgBtn && !lgBtn.dataset.opt1Lg) { lgBtn.dataset.opt1Lg = '1'; lgBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V?.openLanguagePickerModal?.(); }, true); }

    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-st-nav]');
      if (nav) setTimeout(() => enforceActiveTab(nav.getAttribute('data-st-nav')), 30);
      const lb = e.target.closest('[data-lg], [data-lang]');
      if (lb) { const c = lb.getAttribute('data-lg') || lb.getAttribute('data-lang'); setTimeout(() => { applyStudioI18n(c); paintStatsAndLabels(); }, 120); }
    }, true);

    const prof = document.getElementById('stScreen-profile');
    if (prof && !prof.dataset.opt1Obs) {
      prof.dataset.opt1Obs = '1';
      let tmr = null;
      new MutationObserver(() => { clearTimeout(tmr); tmr = setTimeout(paintStatsAndLabels, 120); }).observe(prof, { childList: true, subtree: true });
    }

    enforceActiveTab(); applyStudioI18n(); pullScores(); syncLiveHud(); paintStatsAndLabels(); refreshStudioData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(wireRealStudioControls, 160));
  else setTimeout(wireRealStudioControls, 160);
})();
