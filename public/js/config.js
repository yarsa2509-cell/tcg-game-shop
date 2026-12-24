// For Firebase Hosting pointing to a separate Render backend, replace '' with 'https://your-app.onrender.com'
window.TCG_API_BASE = '';

window.TCG = {
  api(path) {
    return `${window.TCG_API_BASE}${path}`;
  },
  getUser() {
    try {
      const saved = JSON.parse(localStorage.getItem('tcg_user_profile') || 'null');
      if (saved && saved.userId) return saved;
    } catch (_) {}
    let guestId = localStorage.getItem('tcg_guest_id');
    if (!guestId) {
      guestId = `GUEST-${Math.floor(10000 + Math.random() * 90000)}`;
      localStorage.setItem('tcg_guest_id', guestId);
    }
    return {
      userId: guestId,
      name: `Guest ${guestId.slice(-4)}`,
      avatar: '/assets/logos/tcg-logo.svg',
      isGuest: true,
    };
  },
  saveUser(profile) {
    localStorage.setItem('tcg_user_profile', JSON.stringify(profile));
  },
  formatMmk(num) {
    return `${Number(num || 0).toLocaleString('en-US')} MMK`;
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
