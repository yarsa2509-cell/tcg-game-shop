window.TCG_I18N = {
  dict: {
    my: {
      nav_store: 'စတိုး',
      nav_live: 'တိုက်ရိုက်',
      nav_tournaments: 'ပြိုင်ပွဲ',
      nav_highlights: 'ဗီဒီယို',
      nav_profile: 'ပရိုဖိုင်',
      step_1: 'ဂိမ်းရွေးချယ်ပါ',
      step_2: 'ဂိမ်းအိုင်ဒီ ထည့်ပါ',
      step_3: 'စိန် / UC ရွေးချယ်ပါ (ဘေးသို့ဆွဲကြည့်နိုင်)',
      step_4: 'ငွေလွှဲမည့် ဘဏ်ရွေးပါ',
      step_5: 'ငွေလွှဲပြေစာ တင်ပါ',
      confirm_topup: 'အော်ဒါအတည်ပြုမည်',
      btn_verify: 'ID စစ်မည်',
      btn_fill_id: 'သိမ်းထားသော ID ဖြည့်မည်',
      help_btn: 'အကူအညီတောင်းရန်',
      login_btn: 'အကောင့်ဝင်ရန်',
      logout_btn: 'အကောင့်ထွက်မည်',
      order_tracker: 'အော်ဒါအခြေအနေ စစ်ဆေးရန်',
      notif_title: 'သတိပေးချက်နှင့် ဘာသာစကား',
    },
    en: {
      nav_store: 'Store',
      nav_live: 'Live',
      nav_tournaments: 'Tournaments',
      nav_highlights: 'Highlights',
      nav_profile: 'Profile',
      step_1: 'Select Game',
      step_2: 'Enter Game ID',
      step_3: 'Select Diamonds / UC (Swipe to Browse)',
      step_4: 'Select Payment Bank',
      step_5: 'Upload Payment Slip',
      confirm_topup: 'Confirm Top-Up',
      btn_verify: 'Verify ID',
      btn_fill_id: 'Fill Saved ID',
      help_btn: 'Help & Support',
      login_btn: 'Sign In',
      logout_btn: 'Logout',
      order_tracker: 'Order Tracker',
      notif_title: 'Notifications & Language',
    },
    th: {
      nav_store: 'ร้านค้า',
      nav_live: 'ถ่ายทอดสด',
      nav_tournaments: 'ทัวร์นาเมนต์',
      nav_highlights: 'ไฮไลท์',
      nav_profile: 'โปรไฟล์',
      step_1: 'เลือกเกม',
      step_2: 'กรอกไอดีเกม',
      step_3: 'เลือกเพชร / UC (เลื่อนดูได้)',
      step_4: 'เลือกธนาคาร',
      step_5: 'อัปโหลดสลิปโอนเงิน',
      confirm_topup: 'ยืนยันคำสั่งซื้อ',
      btn_verify: 'ตรวจสอบไอดี',
      btn_fill_id: 'ใช้ไอดีที่บันทึกไว้',
      help_btn: 'ขอความช่วยเหลือ',
      login_btn: 'เข้าสู่ระบบ',
      logout_btn: 'ออกจากระบบ',
      order_tracker: 'ติดตามคำสั่งซื้อ',
      notif_title: 'การแจ้งเตือนและภาษา',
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
    return this.dict[lang]?.[key] || this.dict.my[key] || key;
  },
  apply() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = this.t(el.dataset.i18n);
      if (val) el.textContent = val;
    });
  },
};
