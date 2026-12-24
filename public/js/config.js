// If hosting frontend separately on Firebase Hosting, set this to your Render URL:
// e.g. window.TCG_API_BASE = 'https://tcg-game-shop.onrender.com';
window.TCG_API_BASE = '';

window.TCG = {
  api(path) {
    return `${window.TCG_API_BASE}${path}`;
  },
  getTheme() {
    return localStorage.getItem('tcg_theme') || 'blue';
  },
  setTheme(theme) {
    const t = theme === 'gold' ? 'gold' : 'blue';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('tcg_theme', t);
    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.themeBtn === t);
    });
    const shield = document.getElementById('brandShieldImg');
    if (shield) {
      shield.src = t === 'gold' ? '/assets/images/tcg-emblem-gold.png' : '/assets/images/tcg-emblem-blue.png';
    }
  },
  initShell() {
    this.setTheme(this.getTheme());
    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.addEventListener('click', () => this.setTheme(b.dataset.themeBtn));
    });

    const u = this.getUser();
    const chipName = document.getElementById('headerUserName');
    const chipAvatar = document.getElementById('headerUserAvatar');
    if (chipName) chipName.textContent = u.isGuest ? u.userId : u.name;
    if (chipAvatar && u.avatar) chipAvatar.src = u.avatar;

    const menuBtn = document.getElementById('mobileMenuBtn');
    const drawer = document.getElementById('mobileDrawer');
    const overlay = document.getElementById('mobileDrawerOverlay');
    const closeBtn = document.getElementById('closeDrawerBtn');
    const closeDrawer = () => {
      drawer?.classList.remove('open');
      overlay?.classList.remove('open');
    };
    menuBtn?.addEventListener('click', () => {
      drawer?.classList.add('open');
      overlay?.classList.add('open');
    });
    overlay?.addEventListener('click', closeDrawer);
    closeBtn?.addEventListener('click', closeDrawer);
  },
  getUser() {
    try {
      const saved = JSON.parse(localStorage.getItem('tcg_user_profile') || 'null');
      if (saved && saved.userId) return saved;
    } catch (_) {}
    let guestId = localStorage.getItem('tcg_guest_id');
    if (!guestId) {
      guestId = `TCG-${Math.floor(1000 + Math.random() * 9000)}`;
      localStorage.setItem('tcg_guest_id', guestId);
    }
    return {
      userId: guestId,
      name: guestId,
      avatar: '/assets/images/tcg-emblem-blue.png',
      isGuest: true,
    };
  },
  saveUser(profile) {
    localStorage.setItem('tcg_user_profile', JSON.stringify(profile));
  },
  formatMmk(num) {
    return `${Number(num || 0).toLocaleString('en-US')} MMK`;
  },
  timeAgo(iso) {
    const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diff < 30) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  },
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },
  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },
};
