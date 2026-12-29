(function () {
  'use strict';
  const V = window.TIVO_V52;
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';

  function fixStudioLiveRealControls() {
    if (!isStudio) return;
    const liveScr = document.getElementById('stScreen-live');
    if (liveScr) liveScr.classList.remove('v531-clean');

    const fakeShell = document.getElementById('v52ProShell');
    const monitor = document.getElementById('stMonitorShell');
    if (fakeShell) {
      if (monitor && fakeShell.contains(monitor) && fakeShell.parentNode) {
        fakeShell.parentNode.insertBefore(monitor, fakeShell);
      }
      fakeShell.remove();
    }

    document.querySelectorAll('nav button, .st-bottom-nav button, .bottom-nav button').forEach((b) => {
      if (/^Live\s*CM$/i.test((b.textContent || '').trim())) b.classList.add('v541-hide');
    });

    if (monitor && !document.getElementById('v541StudioBar')) {
      const PRESETS = ['480p', '720p', '1080p', '1080p60'];
      let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
      if (!PRESETS.includes(activeQ)) activeQ = '720p';

      const bar = document.createElement('div');
      bar.id = 'v541StudioBar'; bar.className = 'v541-studio-bar';
      bar.innerHTML = `
        <div class="v541-studio-row">
          <div class="v52-q-group" id="v541QGroup">
            ${PRESETS.map((k) => `<button type="button" class="v52-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" id="v541DragBtn" class="v52-btn v52-btn-sm">Drag: OFF</button>
            <button type="button" id="v541LinkShopBtn" class="v52-pill" style="border:none;cursor:pointer;">TIVO SHOP ချိတ်ရန်</button>
            <span class="v52-pill v52-pill-gold"><strong id="v541GiftBal">0 MMK</strong></span>
          </div>
        </div>
        <div class="v541-studio-actions">
          <button type="button" id="v541VidBtn" class="v52-btn v52-btn-primary v52-btn-sm">Video / Highlight တင်</button>
          <button type="button" id="v541ExBtn" class="v52-btn v52-btn-gold v52-btn-sm">လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</button>
          <button type="button" id="v541BmBtn" class="v52-btn v52-btn-sm">Blue Mark (၁ လ အခမဲ့)</button>
          ${V?.isNativeApp ? '<a href="/" class="v52-btn v52-btn-sm">TIVO SHOP</a>' : '<button type="button" id="v541ApkBtn" class="v52-btn v52-btn-sm">Studio APK သွင်းရန်</button>'}
        </div>`;
      monitor.parentNode.insertBefore(bar, monitor.nextSibling);

      bar.querySelectorAll('[data-q]').forEach((b) => {
        b.onclick = () => {
          activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
          bar.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b));
          V?.toast?.(`Stream Quality: ${activeQ}`);
        };
      });
      bar.querySelector('#v541DragBtn').onclick = () => {
        const on = document.body.classList.toggle('v52-drag-on');
        bar.querySelector('#v541DragBtn').textContent = on ? 'Drag: ON' : 'Drag: OFF';
        bar.querySelector('#v541DragBtn').classList.toggle('v52-btn-success', on);
        V?.toast?.(on ? 'Canvas Overlay များကို လက်ဖြင့်ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ အပေါ်/အောက် ပုံမှန်ဆွဲနိုင်ပါပြီ');
      };
      bar.querySelector('#v541VidBtn').onclick = () => document.getElementById('v52PfVid')?.click();
      bar.querySelector('#v541ExBtn').onclick = () => document.getElementById('v52PfEx')?.click();
      bar.querySelector('#v541LinkShopBtn').onclick = () => document.getElementById('v52PfLk')?.click();
      bar.querySelector('#v541BmBtn').onclick = () => V?.openBlueMarkWizard?.();
      bar.querySelector('#v541ApkBtn')?.addEventListener('click', () => {
        V?.openPlayStoreInstallSheet?.({
          title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
          appIconUrl: '/assets/images/studio-logo.png?v=541', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
        });
      });

      if (V?.getToken?.()) {
        fetch(V.api('/api/v52/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => {
            if (!d.ok) return;
            const gb = document.getElementById('v541GiftBal');
            if (gb) gb.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
            const lk = document.getElementById('v541LinkShopBtn');
            if (lk) {
              lk.textContent = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'TIVO SHOP ချိတ်ရန်';
              lk.className = `v52-pill ${d.linkedShopAccount ? 'v52-pill-green' : 'v52-pill-red'}`;
            }
          }).catch(() => {});
      }
    }

    const prof = document.getElementById('stScreen-profile');
    if (prof) {
      const obsoletePatterns = [
        /Live\s*အရည်အသွေးနှင့်\s*ထုတ်လွှင့်မှု\s*Setting/i,
        /TIVO\s*STUDIO\s*Web\s*App\s*ထည့်မည်/i,
        /Check\s*Studio\s*Update/i,
        /TIVO\s*STUDIO\s*အကြောင်း/i,
      ];
      prof.querySelectorAll('button, a, div').forEach((el) => {
        if (el.id === 'stScreen-profile' || el.children.length > 6) return;
        const tx = (el.textContent || '').trim();
        if (!tx || tx.length > 150) return;
        if (obsoletePatterns.some((rx) => rx.test(tx))) {
          const row = el.closest('button, a, .st-menu-item, .st-set-row, .st-list-item, .menu-row') || el;
          if (row !== prof && row.children.length <= 6 && (row.textContent || '').length < 200) row.classList.add('v541-hide');
        }
      });
    }
  }

  function fixAdminSidebarAndDowngrades() {
    if (!isAdmin) return;
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    if (!sidebar) return;

    const seenCategories = new Set();
    const getCategory = (el) => {
      const pid = String(el.dataset?.panel || '').trim();
      const tx = (el.textContent || '').trim();
      if (/12\s*ရာသီ|၁၂\s*ရာသီ/i.test(tx)) return 'CAT_SEASONAL';
      if (/နိုင်ငံ\/ဒေသ\s*ဘန်း|Geo\s*Block/i.test(tx)) return 'CAT_GEO';
      if (/Blue\s*Mark/i.test(tx)) return 'CAT_BLUEMARK';
      if (/Gift\/View|လက်ဆောင်လဲ/i.test(tx)) return 'CAT_FINANCE';
      if (/တိုင်ကြားမှု/i.test(tx)) return 'CAT_REPORTS';
      if (/Admin\s*ဘက်က\s*ခွင့်ပြုချက်|Master\s*ခွင့်ပြုချက်/i.test(tx)) return 'CAT_PERMS';
      if (/Admin\s*နှိပ်မှဖွင့်မည်/i.test(tx)) return 'CAT_MANUAL_UPDATE';
      return pid ? `PID_${pid}` : '';
    };

    sidebar.querySelectorAll('button, a').forEach((el) => {
      const cat = getCategory(el);
      if (!cat) return;
      if (seenCategories.has(cat)) el.classList.add('v541-hide');
      else seenCategories.add(cat);
    });

    document.querySelectorAll('input').forEach((inp) => {
      const v = String(inp.value || '').trim();
      if (/^(?:52\.0\.\d|41\.0\.\d+)$/.test(v)) inp.value = '54.1.0';
      if (/^TIVO SHOP v52\./i.test(v)) inp.value = 'TIVO SHOP v54.1.0';
      if (/^TIVO STUDIO v41\./i.test(v)) inp.value = 'TIVO STUDIO v54.1.0';
    });
  }

  function guardAgainstDowngradePopup() {
    if (isAdmin) return;
    const hideDowngrade = () => {
      document.querySelectorAll('div').forEach((el) => {
        if (el.children.length > 10) return;
        const tx = (el.textContent || '').trim();
        if (/v54\.0\.0\s*→\s*v(?:52|41)\./i.test(tx) || /TIVO STUDIO v41\.0\./i.test(tx) || /TIVO SHOP v52\.0\./i.test(tx)) {
          const ov = el.closest('[class*="overlay" i], [class*="modal" i], [id*="update" i]') || el;
          if (ov !== document.body && ov !== document.documentElement) ov.remove();
        }
      });
    };
    hideDowngrade(); setTimeout(hideDowngrade, 1200); setTimeout(hideDowngrade, 3000);
  }

  function runFixes() {
    fixStudioLiveRealControls();
    fixAdminSidebarAndDowngrades();
    guardAgainstDowngradePopup();
    if (isLivePage) document.querySelectorAll('#v52VideoFeedWrap a[href="/studio.html"]').forEach((el) => el.remove());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(runFixes, 450); setTimeout(runFixes, 1400); });
  else { setTimeout(runFixes, 450); setTimeout(runFixes, 1400); }
})();
