(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;

  const isStudioNative = Boolean(window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent));
  const QUALITY_PRESETS = {
    '480p': { label: '480p SD', w: 854, h: 480, fps: 24, bitrate: 1200000 },
    '720p': { label: '720p HD', w: 1280, h: 720, fps: 30, bitrate: 2500000 },
    '1080p': { label: '1080p FHD', w: 1920, h: 1080, fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p 60fps', w: 1920, h: 1080, fps: 60, bitrate: 6000000 },
  };
  let activeQuality = localStorage.getItem('tivo_st_quality') || '720p';

  const _origCreateOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = window._tivoDesiredQuality || QUALITY_PRESETS[activeQuality];
      if (q && q.bitrate) {
        this.getSenders().forEach((sender) => {
          if (sender.track && sender.track.kind === 'video' && sender.getParameters && sender.setParameters) {
            const p = sender.getParameters() || {};
            if (!Array.isArray(p.encodings) || !p.encodings.length) p.encodings = [{}];
            p.encodings[0].maxBitrate = q.bitrate;
            p.encodings[0].maxFramerate = q.fps || 30;
            sender.setParameters(p).catch(() => {});
          }
        });
      }
    } catch (_) {}
    return _origCreateOffer.apply(this, args);
  };

  function forceNoDefaultWatermark() {
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) {
      window._stWmVisible = false;
      window._stWmImg = null;
    }
    const chk = document.getElementById('stLiveWmToggle');
    if (chk && !chk.dataset.v46Init) { chk.dataset.v46Init = '1'; if (!window._stWmImg) chk.checked = false; }
  }

  function applyQualityConstraints() {
    const p = QUALITY_PRESETS[activeQuality] || QUALITY_PRESETS['720p'];
    const isPortrait = window.innerWidth <= 768;
    window._tivoDesiredQuality = { ...p, width: isPortrait ? p.h : p.w, height: isPortrait ? p.w : p.h };
    window.TIVO_V46?.toast?.(`Stream Quality: ${p.label} (${Math.round(p.bitrate / 1000)} kbps)`);
  }

  function injectStudioProBar() {
    const target = document.getElementById('stMonitorShell') || document.querySelector('#stScreen-live');
    if (!target || document.getElementById('v46StudioProBar')) return;
    const bar = document.createElement('div');
    bar.id = 'v46StudioProBar'; bar.className = 'v46-studio-pro-bar';
    bar.innerHTML = `<select id="v46QualitySel" class="v46-select" style="width:auto;min-width:130px;flex:1 1 130px;padding:7px 10px;font-size:12px;"><option value="480p">480p SD • 1.2 Mbps</option><option value="720p">720p HD • 2.5 Mbps</option><option value="1080p">1080p Full HD • 4.5 Mbps</option><option value="1080p60">1080p 60fps • 6.0 Mbps</option></select><button type="button" id="v46StFlipCamBtn" class="v46-btn v46-btn-sm">ကင်မရာ လှည့်</button><button type="button" id="v46StMirrorBtn" class="v46-btn v46-btn-sm">Mirror</button><button type="button" id="v46StRotBtn" class="v46-btn v46-btn-sm">Rotate 90°</button><button type="button" id="v46StAspectBtn" class="v46-btn v46-btn-sm">9:16 / 16:9</button><button type="button" id="v46StDualBtn" class="v46-btn v46-btn-sm">ဖုန်း ၂ လုံးချိတ်</button><button type="button" id="v46StBmBtn" class="v46-btn v46-btn-sm v46-btn-primary">Blue Mark</button><a href="/" class="v46-btn v46-btn-sm" style="text-decoration:none;">TIVO SHOP ဝဘ်ဆိုက်</a>${isStudioNative ? '' : '<button type="button" id="v46StApkBtn" class="v46-btn v46-btn-sm v46-btn-success">Studio App သွင်းရန်</button>'}`;
    target.parentNode.insertBefore(bar, target.nextSibling);
    const qSel = bar.querySelector('#v46QualitySel'); qSel.value = activeQuality;
    qSel.onchange = () => { activeQuality = qSel.value; localStorage.setItem('tivo_st_quality', activeQuality); applyQualityConstraints(); };
    bar.querySelector('#v46StFlipCamBtn').onclick = () => document.getElementById('stFlipCamBtn')?.click();
    bar.querySelector('#v46StMirrorBtn').onclick = () => (document.getElementById('stMainMirrorBtn') || document.getElementById('stMirrorCamBtn'))?.click?.();
    bar.querySelector('#v46StRotBtn').onclick = () => (document.getElementById('stCamRotBtn') || document.getElementById('stRotateCamBtn'))?.click?.();
    bar.querySelector('#v46StAspectBtn').onclick = () => document.getElementById('stAspectToggleBtn')?.click();
    bar.querySelector('#v46StDualBtn').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150); };
    bar.querySelector('#v46StBmBtn').onclick = () => window.TIVO_V46?.openZeroIdBlueMarkModal?.();
    bar.querySelector('#v46StApkBtn')?.addEventListener('click', () => {
      window.TIVO_V46?.openPlayStoreInstallModal?.({
        title: 'TIVO STUDIO Official App', subtitle: '1080p HD Live၊ Dual-Phone Link နှင့် Scoreboard စနစ်',
        promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
        appIconUrl: '/assets/images/studio-logo.png?v=460', mediaType: 'image', mediaUrl: '/assets/images/studio-og.png?v=460',
        appRating: '4.9', appCategory: 'Video Tools', appDeveloper: 'TIVO STUDIO Official',
        fileUrl: '/api/studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)', skipSeconds: 0,
      }, true);
    });
  }

  function boot() { forceNoDefaultWatermark(); injectStudioProBar(); setTimeout(forceNoDefaultWatermark, 1200); setTimeout(injectStudioProBar, 1200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
