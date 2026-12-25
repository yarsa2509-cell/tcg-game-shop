window.TCG_I18N = {
  dict: {
    my: {
      nav_store: 'Store',
      nav_live: 'Live Arena',
      nav_tournaments: 'Tournaments',
      nav_highlights: 'Highlights',
      nav_profile: 'Profile',
      strip_verified: 'OFFICIAL 24/7 AUTO DIRECT TOP-UP • STRICT PAYMENT VERIFIED • LIVE ESPORTS',
      step_1: 'ဂိမ်းရွေးချယ်ပါ (SELECT GAME)',
      step_2: 'ဂိမ်းအိုင်ဒီထည့်ပါ (ENTER GAME ID)',
      step_3: 'Diamond / UC ရွေးချယ်ပါ',
      step_4: 'ငွေပေးချေမည့် ဘဏ်ရွေးပါ',
      step_5: 'ငွေလွှဲပြေစာတင်ရန် (SLIP UPLOAD)',
      confirm_topup: 'CONFIRM TOP-UP',
      share_title: 'သူငယ်ချင်းများထံ မျှဝေမည် (Share)',
      copied: 'Link ကူးပြီးပါပြီ ✓',
    },
    en: {
      nav_store: 'Store',
      nav_live: 'Live Arena',
      nav_tournaments: 'Tournaments',
      nav_highlights: 'Highlights',
      nav_profile: 'Profile',
      strip_verified: 'OFFICIAL 24/7 AUTO DIRECT TOP-UP • STRICT PAYMENT VERIFIED • LIVE ESPORTS',
      step_1: 'SELECT GAME',
      step_2: 'ENTER GAME ID',
      step_3: 'SELECT PACKAGE',
      step_4: 'PAYMENT METHOD',
      step_5: 'UPLOAD PAYMENT SLIP',
      confirm_topup: 'CONFIRM TOP-UP',
      share_title: 'Share With Friends',
      copied: 'Link Copied ✓',
    },
    th: {
      nav_store: 'ร้านค้า',
      nav_live: 'ถ่ายทอดสด',
      nav_tournaments: 'ทัวร์นาเมนต์',
      nav_highlights: 'ไฮไลท์',
      nav_profile: 'โปรไฟล์',
      strip_verified: 'เติมเกมอัตโนมัติ 24 ชม. • ตรวจสอบสลิปจริง 100% • อีสปอร์ตสด',
      step_1: 'เลือกเกม (SELECT GAME)',
      step_2: 'กรอกไอดีเกม (ENTER GAME ID)',
      step_3: 'เลือกแพ็กเกจ (SELECT PACKAGE)',
      step_4: 'เลือกธนาคารชำระเงิน',
      step_5: 'อัปโหลดสลิปการโอนเงิน',
      confirm_topup: 'ยืนยันการเติมเกม',
      share_title: 'แชร์ให้เพื่อน',
      copied: 'คัดลอกลิงก์แล้ว ✓',
    },
  },
  detectLang() {
    const saved = localStorage.getItem('tcg_lang');
    if (saved && saved !== 'auto' && this.dict[saved]) return saved;
    const navLang = (navigator.language || 'my').toLowerCase();
    if (navLang.startsWith('my')) return 'my';
    if (navLang.startsWith('th')) return 'th';
    return 'en';
  },
  t(key) {
    const lang = this.detectLang();
    return this.dict[lang]?.[key] || this.dict.en[key] || key;
  },
  apply() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      const val = this.t(k);
      if (val) el.textContent = val;
    });
  },
};
