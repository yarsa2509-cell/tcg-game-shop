(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const isStudioNative = Boolean(window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent));
  const PRESETS = { '480p': { fps: 24, bitrate: 1200000 }, '720p': { fps: 30, bitrate: 2500000 }, '1080p': { fps: 30, bitrate: 4500000 }, '1080p60': { fps: 60, bitrate: 6000000 } };
  let activeQ = localStorage.getItem('tivo_st_quality') || '720p';

  const origOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = PRESETS[activeQ] || PRESETS['720p'];
      this.getSenders().forEach((s) => {
        if (s.track?.kind === 'video' && s.getParameters && s.setParameters) {
          const p = s.getParameters() || {}; if (!Array.isArray(p.encodings) || !p.encodings.length) p.encodings = [{}];
          p.encodings[0].maxBitrate = q.bitrate; p.encodings[0].maxFramerate = q.fps;
          s.setParameters(p).catch(() => {});
        }
      });
    } catch (_) {}
    return origOffer.apply(this, args);
  };

  function boot() {
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) { window._stWmVisible = false; window._stWmImg = null; }
    const target = document.getElementById('stMonitorShell') || document.querySelector('#stScreen-live');
    if (!target || document.getElementById('v46StudioProBar')) return;
    const bar = document.createElement('div'); bar.id = 'v46StudioProBar'; bar.className = 'v46-studio-pro-bar';
    bar.innerHTML = `<select id="v46QSel" class="v46-select" style="width:auto;min-width:130px;flex:1 1 130px;padding:7px 9px;font-size:12px;"><option value="480p">480p SD (1.2M)</option><option value="720p">720p HD (2.5M)</option><option value="1080p">1080p FHD (4.5M)</option><option value="1080p60">1080p 60fps (6M)</option></select><button type="button" id="v46Flip" class="v46-btn v46-btn-sm">ကင်မရာ လှည့်</button><button type="button" id="v46Asp" class="v46-btn v46-btn-sm">9:16 / 16:9</button><button type="button" id="v46Dual" class="v46-btn v46-btn-sm">ဖုန်း ၂ လုံးချိတ်</button><button type="button" id="v46Bm" class="v46-btn v46-btn-sm v46-btn-primary">Blue Mark</button><a href="/" class="v46-btn v46-btn-sm">TIVO SHOP ဝဘ်ဆိုက်</a>${isStudioNative ? '' : '<button type="button" id="v46StApk" class="v46-btn v46-btn-sm v46-btn-success">Studio App သွင်းရန်</button>'}`;
    target.parentNode.insertBefore(bar, target.nextSibling);
    const qs = bar.querySelector('#v46QSel'); qs.value = activeQ;
    qs.onchange = () => { activeQ = qs.value; localStorage.setItem('tivo_st_quality', activeQ); window.TIVO_V46?.toast?.(`Stream Quality: ${activeQ}`); };
    bar.querySelector('#v46Flip').onclick = () => document.getElementById('stFlipCamBtn')?.click();
    bar.querySelector('#v46Asp').onclick = () => document.getElementById('stAspectToggleBtn')?.click();
    bar.querySelector('#v46Dual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    bar.querySelector('#v46Bm').onclick = () => window.TIVO_V46?.openZeroIdBlueMarkModal?.();
    bar.querySelector('#v46StApk')?.addEventListener('click', () => window.TIVO_V46?.openPlayStoreInstallModal?.({
      title: 'TIVO STUDIO Official App', subtitle: '1080p HD Live နှင့် Dual-Phone Link စနစ်',
      promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ထဲ တန်းသွင်းပေးပါမည်',
      appIconUrl: '/assets/images/studio-logo.png?v=461', mediaType: 'image', mediaUrl: '/assets/images/studio-og.png?v=461',
      appRating: '4.9', appCategory: 'Video Tools', appDeveloper: 'TIVO STUDIO Official',
      fileUrl: '/api/studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)', skipSeconds: 0,
    }, true));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 500));
  else setTimeout(boot, 500);
})();
