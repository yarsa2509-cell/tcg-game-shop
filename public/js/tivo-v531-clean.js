(function () {
  'use strict';
  const V = window.TIVO_V52;
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';

  const SUB_MAP = {
    editProfSub:  { my: 'အမည်၊ ဖုန်း၊ MLBB / PUBG / Free Fire ID', en: 'Name, Phone, MLBB / PUBG / Free Fire ID', th: 'ชื่อ, เบอร์โทร, ไอดี MLBB / PUBG / Free Fire', zh: '姓名、手机号、MLBB / PUBG / Free Fire ID', id: 'Nama, Telepon, ID MLBB / PUBG / Free Fire', vi: 'Tên, SĐT, ID MLBB / PUBG / Free Fire', ja: '名前・電話番号・ゲームID', ko: '이름, 전화번호, 게임 ID' },
    darkModeSub:  { my: 'အမှောင် (Dark Blue)', en: 'Dark Mode (Dark Blue)', th: 'โหมดมืด (Dark Blue)', zh: '深色模式 (Dark Blue)', id: 'Mode Gelap (Dark Blue)', vi: 'Chế độ tối (Dark Blue)', ja: 'ダークモード (Dark Blue)', ko: '다크 모드 (Dark Blue)' },
    pushSub:      { my: 'Background Push ဖွင့်ထားသည်', en: 'Background Push Enabled', th: 'เปิดการแจ้งเตือนพื้นหลังแล้ว', zh: '已开启后台推送通知', id: 'Push Latar Belakang Aktif', vi: 'Đã bật thông báo nền', ja: 'バックグラウンド通知オン', ko: '백그라운드 알림 켜짐' },
    passSub:      { my: 'အကောင့်လုံခြုံရေး စကားဝှက်အသစ် သတ်မှတ်ရန်', en: 'Set a new secure account password', th: 'ตั้งรหัสผ่านใหม่เพื่อความปลอดภัยของบัญชี', zh: '设置新的安全账号密码', id: 'Atur kata sandi keamanan akun baru', vi: 'Đặt mật khẩu bảo mật mới cho tài khoản', ja: '新しいセキュリティパスワードを設定', ko: '새 보안 비밀번호 설정' },
    installSub:   { my: 'ဖုန်းထဲ ထည့်သွင်းခြင်းနှင့် APK ဒေါင်းလုဒ်', en: 'Install directly on phone & APK Download', th: 'ติดตั้งลงมือถือโดยตรงและดาวน์โหลด APK', zh: '直接安装到手机与 APK 下载', id: 'Pasang langsung di ponsel & Unduh APK', vi: 'Cài đặt trực tiếp & Tải APK', ja: 'スマホへ直接インストール・APKダウンロード', ko: '휴대폰 직접 설치 및 APK 다운로드' },
    bmSub:        { my: '၁ လ အခမဲ့ • မျက်နှာစကန် ၃ ဆင့် (Zero-ID)', en: '1-Month Free Trial • 3-Step Face Scan', th: 'ทดลองใช้ฟรี 1 เดือน • สแกนใบหน้า 3 ขั้นตอน', zh: '首月免费试用 • 3步人脸认证', id: 'Gratis 1 Bulan • Scan Wajah 3 Langkah', vi: 'Miễn phí 1 tháng • Quét khuôn mặt 3 bước', ja: '1ヶ月無料体験 • 3段階顔認証', ko: '1개월 무료 체험 • 3단계 얼굴 인증' },
    studioBioSub: { my: 'Channel အမည်၊ ဖုန်းနံပါတ်၊ Game ID၊ Studio Bio', en: 'Channel Name, Phone, Game ID, Studio Bio', th: 'ชื่อช่อง, เบอร์โทร, ไอดีเกม, ประวัติช่อง', zh: '频道名称、手机号、游戏ID、简介', id: 'Nama Channel, Telepon, ID Game, Bio', vi: 'Tên kênh, SĐT, ID Game, Giới thiệu', ja: 'チャンネル名・電話・ゲームID・自己紹介', ko: '채널명, 전화번호, 게임ID, 소개' },
    aiSub:        { my: 'စာ၊ ပုံ၊ Website Link နှင့် အသံဖြင့် အကူအညီရယူရန်', en: 'Get AI help with text, image, link & voice', th: 'รับความช่วยเหลือ AI ด้วยข้อความ รูปภาพ ลิงก์ และเสียง', zh: '使用文字、图片、链接和语音获取 AI 帮助', id: 'Bantuan AI dengan teks, gambar, tautan & suara', vi: 'Trợ giúp AI bằng văn bản, ảnh, liên kết & giọng nói', ja: 'テキスト・画像・リンク・音声でAIサポート', ko: '텍스트, 이미지, 링크, 음성 AI 지원' },
    studioApkSub: { my: 'တရားဝင် TIVO-STUDIO.apk ဖုန်းထဲသွင်းရန်', en: 'Official Signed TIVO-STUDIO.apk Install', th: 'ติดตั้งแอป TIVO-STUDIO.apk อย่างเป็นทางการ', zh: '安装官方正版 TIVO-STUDIO.apk', id: 'Pasang TIVO-STUDIO.apk Resmi', vi: 'Cài đặt TIVO-STUDIO.apk chính thức', ja: '公式 TIVO-STUDIO.apk をインストール', ko: '공식 TIVO-STUDIO.apk 설치' },
    supportSub:   { my: 'လမ်းညွှန်များနှင့် Support Team ဆက်သွယ်ရန်', en: 'Guides & Contact Support Team', th: 'คู่มือและติดต่อทีมงานช่วยเหลือ', zh: '使用指南与联系客服团队', id: 'Panduan & Hubungi Tim Dukungan', vi: 'Hướng dẫn & Liên hệ đội ngũ hỗ trợ', ja: 'ガイド・サポートチームへ連絡', ko: '가이드 및 고객지원 문의' },
    stNavLive:    { my: 'Live', en: 'Live', th: 'ไลฟ์', zh: '直播', id: 'Live', vi: 'Live', ja: 'ライブ', ko: '라이브' },
    stNavSources: { my: 'Sources', en: 'Sources', th: 'แหล่งภาพ', zh: '画面源', id: 'Sumber', vi: 'Nguồn', ja: 'ソース', ko: '소스' },
    stNavMatch:   { my: 'Match', en: 'Match', th: 'แมตช์', zh: '赛事', id: 'Laga', vi: 'Trận đấu', ja: '試合', ko: '매치' },
    stNavProfile: { my: 'Profile', en: 'Profile', th: 'โปรไฟล์', zh: '我的', id: 'Profil', vi: 'Hồ sơ', ja: 'プロフィール', ko: '프로필' },
  };
  const SUB_RULES = [
    [/အမည်၊\s*ဖုန်း.*Free Fire ID|Name,\s*Phone.*Free Fire ID|ชื่อ,\s*เบอร์โทร/i, 'editProfSub'],
    [/အမှောင်\s*\(Dark Blue\)|Dark Mode\s*\(Dark Blue\)|โหมดมืด/i, 'darkModeSub'],
    [/Background Push\s*ဖွင့်ထားသည်|Background Push Enabled|เปิดการแจ้งเตือนพื้นหลัง/i, 'pushSub'],
    [/အကောင့်လုံခြုံရေး\s*စကားဝှက်|Set a new secure account password|ตั้งรหัสผ่านใหม่/i, 'passSub'],
    [/ဖုန်းထဲ\s*ထည့်သွင်းခြင်းနှင့်\s*APK|Install directly on phone|ติดตั้งลงมือถือโดยตรง/i, 'installSub'],
    [/18\+\s*KYC|Studio Creator Mark|၁ လ\s*အခမဲ့.*မျက်နှာစကန်/i, 'bmSub'],
    [/Channel\s*အမည်.*Studio Bio|Channel Name.*Studio Bio/i, 'studioBioSub'],
    [/စာ၊\s*ပုံ၊\s*Website Link|Get AI help with text/i, 'aiSub'],
    [/Signed Android APK|TIVO-STUDIO\.apk\s*ဖုန်းထဲ/i, 'studioApkSub'],
    [/လမ်းညွှန်များနှင့်\s*Support Team|Guides & Contact Support/i, 'supportSub'],
  ];

  function getSyncedLang() {
    const l = localStorage.getItem('tivo_lang') || localStorage.getItem('tcg_lang') || localStorage.getItem('studio_lang') || 'my';
    return SUB_MAP.editProfSub[l] ? l : 'my';
  }

  function syncAllSubtitlesAndNav(forceLang) {
    const code = forceLang || getSyncedLang();
    localStorage.setItem('tivo_lang', code);
    localStorage.setItem('tcg_lang', code);
    localStorage.setItem('studio_lang', code);
    if (V?.applyGlobalLanguage) V.applyGlobalLanguage(code);

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const p = node.parentElement;
      if (!p || p.closest('script, style, input, textarea, select')) continue;
      const raw = node.nodeValue.trim();
      if (!raw || raw.length > 140) continue;
      for (const [rx, key] of SUB_RULES) {
        if (rx.test(raw)) { node.nodeValue = SUB_MAP[key][code]; break; }
      }
      if (/v52\.0\.\d|v41\.\d\.\d/i.test(raw)) {
        node.nodeValue = raw.replace(/v52\.0\.\d|v41\.\d\.\d/gi, 'v53.1.0');
      }
    }
    if (isStudio) {
      document.querySelectorAll('[data-st-nav]').forEach((btn) => {
        const k = btn.getAttribute('data-st-nav');
        const map = { live: 'stNavLive', sources: 'stNavSources', match: 'stNavMatch', profile: 'stNavProfile' };
        if (!map[k]) return;
        const lbl = Array.from(btn.querySelectorAll('span, small, div')).find((el) => el.children.length === 0);
        if (lbl) lbl.textContent = SUB_MAP[map[k]][code];
      });
    }
  }

  document.addEventListener('click', (e) => {
    const langBtn = e.target.closest('[data-lang], [data-lg]');
    if (langBtn) {
      const picked = langBtn.getAttribute('data-lang') || langBtn.getAttribute('data-lg');
      if (picked && SUB_MAP.editProfSub[picked]) setTimeout(() => syncAllSubtitlesAndNav(picked), 120);
    }
  }, true);

  function enforceShopHighlightsWatchOnly() {
    if (!isLivePage) return;
    const wrap = document.getElementById('v52VideoFeedWrap');
    if (wrap) {
      wrap.querySelectorAll('a[href="/studio.html"], button').forEach((el) => {
        if (/Video\s*\/\s*Highlight\s*တင်မည်|Upload/i.test(el.textContent || '')) el.remove();
      });
    }
  }

  let liveRecorder = null, recordedChunks = [];
  function startCanvasHighlightRecording() {
    recordedChunks = [];
    try {
      const cv = document.getElementById('studioCanvas');
      if (!cv || typeof cv.captureStream !== 'function' || typeof MediaRecorder === 'undefined') return;
      const stream = cv.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8') ? 'video/webm;codecs=vp8' : 'video/webm';
      liveRecorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2000000 });
      liveRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data); };
      liveRecorder.start(2000);
    } catch (_) { liveRecorder = null; }
  }

  function openPostLiveHighlightModal(recordedBlob) {
    if (!V) return;
    document.getElementById('v531PostLiveModal')?.remove();
    const blobUrl = recordedBlob && recordedBlob.size > 1000 ? URL.createObjectURL(recordedBlob) : '';
    let uploadBase64 = '';
    if (recordedBlob && recordedBlob.size > 1000 && recordedBlob.size < 45 * 1024 * 1024) {
      const r = new FileReader(); r.onload = () => { uploadBase64 = String(r.result || ''); }; r.readAsDataURL(recordedBlob);
    }
    const ov = document.createElement('div'); ov.id = 'v531PostLiveModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div><strong style="font-size:15.5px;">Live ပြီးဆုံးပါပြီ — Highlight / Video တင်မည်</strong><div style="font-size:11.5px;color:#38BDF8;">ပြီးဆုံးသွားသော Live ကို TIVO SHOP ကြည့်ရှုသူများအတွက် ချက်ချင်းတင်နိုင်သည်</div></div>
        <button type="button" id="v531PlCls" class="v52-btn v52-btn-sm">✕</button>
      </div>
      ${blobUrl ? `<video src="${blobUrl}" class="v531-postlive-vid" controls playsinline></video>` : '<div class="v52-card" style="font-size:12px;color:#94A3B8;">လက်ရှိ Live မှတ်တမ်းဗီဒီယို (သို့) ဖုန်းထဲသိမ်းထားသော Live Clip ဖိုင်ကို ရွေး၍ တင်နိုင်ပါသည်။</div>'}
      <label class="v52-lbl">Highlight / Video ခေါင်းစဉ် *</label>
      <input id="v531PlTitle" class="v52-input" value="Live Match Highlight — ${new Date().toLocaleDateString()}"/>
      <div class="v52-grid-2">
        <div><label class="v52-lbl">အမျိုးအစား</label><select id="v531PlKind" class="v52-select"><option value="highlight">Live Highlight</option><option value="video">Full Live Replay Video</option></select></div>
        <div><label class="v52-lbl">ဂိမ်း</label><input id="v531PlGame" class="v52-input" value="MLBB"/></div>
      </div>
      <label class="v52-lbl">${blobUrl ? 'အခြား Video ဖိုင် ပြောင်းတင်လိုပါက (Optional)' : 'Live Clip ဖိုင် (MP4 / WebM) *'}</label>
      <input id="v531PlFile" type="file" accept="video/mp4,video/webm" class="v52-input"/>
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button type="button" id="v531PlSkip" class="v52-btn" style="flex:1;">မတင်သေးပါ</button>
        <button type="button" id="v531PlPub" class="v52-btn v52-btn-primary" style="flex:1.6;">Highlight ချက်ချင်းတင်မည်</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    const close = () => { if (blobUrl) URL.revokeObjectURL(blobUrl); ov.remove(); };
    ov.querySelector('#v531PlCls').onclick = close;
    ov.querySelector('#v531PlSkip').onclick = close;
    ov.querySelector('#v531PlFile').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { uploadBase64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v531PlPub').onclick = async () => {
      const btn = ov.querySelector('#v531PlPub');
      if (!uploadBase64) return V.toast('Live Video/Highlight ဖိုင် အရင်ရွေးချယ်ပေးပါ', false);
      btn.disabled = true; btn.textContent = 'Highlight တင်နေသည်...';
      try {
        const d = await (await fetch(V.api('/api/v52/studio/videos'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ kind: ov.querySelector('#v531PlKind').value, title: ov.querySelector('#v531PlTitle').value.trim(), game: ov.querySelector('#v531PlGame').value.trim(), videoBase64: uploadBase64 }) })).json();
        if (d.ok) { V.toast('Live Highlight ကို TIVO SHOP တွင် ချက်ချင်းတင်ပြီးပါပြီ!'); close(); }
        else V.toast(d.error || 'Upload error', false);
      } finally { btn.disabled = false; btn.textContent = 'Highlight ချက်ချင်းတင်မည်'; }
    };
  }

  function polishStudioCleanUI() {
    if (!isStudio) return;
    const liveScr = document.getElementById('stScreen-live');
    if (liveScr && document.getElementById('v52ProShell')) liveScr.classList.add('v531-clean');

    const goBtn = document.getElementById('v52BtnGoLive');
    if (goBtn && !goBtn.dataset.v531Hooked) {
      goBtn.dataset.v531Hooked = '1';
      goBtn.addEventListener('click', () => {
        const txt = (goBtn.textContent || '').trim().toUpperCase();
        if (txt === 'END STREAM') startCanvasHighlightRecording();
        else if (txt === 'GO LIVE') {
          if (liveRecorder && liveRecorder.state !== 'inactive') {
            liveRecorder.onstop = () => openPostLiveHighlightModal(new Blob(recordedChunks, { type: 'video/webm' }));
            liveRecorder.stop();
          } else openPostLiveHighlightModal(null);
        }
      });
    }

    document.querySelectorAll('#stScreen-profile button, #stScreen-profile a, #stScreen-profile .st-menu-item, #stScreen-profile .menu-row').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (!tx || tx.length > 200) return;
      if (/Live အရည်အသွေးနှင့် ထုတ်လွှင့်မှု Setting|TIVO STUDIO Web App ထည့်မည်|Check Studio Update|TIVO STUDIO အကြောင်း/i.test(tx)) {
        el.classList.add('v531-hidden-row');
      }
    });
  }

  function polishAdminCleanUI() {
    if (!isAdmin) return;
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    if (!sidebar) return;

    sidebar.querySelectorAll('button, a').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (/အပ်ဒိတ်နှင့် Backup/i.test(tx)) el.innerHTML = el.innerHTML.replace(/အပ်ဒိတ်နှင့် Backup/gi, 'စနစ်၊ AI နှင့် Backup');
      if (/^Master ခွင့်ပြုချက် • Geo • UI$/i.test(tx)) {
        const sp = el.querySelector('span:last-child');
        if (sp) sp.textContent = 'Master ခွင့်ပြုချက် & ၁၂ ရာသီ UI';
      }
    });

    const pMs = document.getElementById('panel-v52-master');
    if (pMs) {
      pMs.querySelectorAll('.v52-card').forEach((c) => {
        if (/နိုင်ငံ\/ဒေသ ဘန်း \(HTTP 451/i.test(c.textContent || '')) c.id = 'v531RemovedGeo';
      });
    }

    if (!document.getElementById('v531AdmUtilWrap')) {
      const utilBtns = Array.from(sidebar.querySelectorAll('button, a')).filter((el) => {
        const tx = (el.textContent || '').trim();
        return /Admin ပင်နံပါတ်ပြောင်း|ဘာသာစကား|အလင်း \/ အမှောင်|Admin Lock|User စတိုးကြည့်မည်/i.test(tx) && !el.closest('#v52SidebarGrp');
      });
      if (utilBtns.length >= 3) {
        const grid = document.createElement('div');
        grid.id = 'v531AdmUtilWrap'; grid.className = 'v531-adm-util-grid';
        const anchor = utilBtns[0].parentElement;
        if (anchor) { anchor.insertBefore(grid, utilBtns[0]); utilBtns.forEach((b) => grid.appendChild(b)); }
      }
    }
  }

  function runAll() {
    syncAllSubtitlesAndNav();
    enforceShopHighlightsWatchOnly();
    polishStudioCleanUI();
    polishAdminCleanUI();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(runAll, 450); setTimeout(runAll, 1400); });
  else { setTimeout(runAll, 450); setTimeout(runAll, 1400); }
})();
