const fs = require('fs');
const path = require('path');
const webpush = require('web-push');
const { DATA_DIR } = require('./dbStore');

const VAPID_FILE = path.join(DATA_DIR, 'vapid.json');
let vapidConfig = null;

function initPush(persistedKeys = null, onGenerated = null) {
  let pub = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  let priv = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  let subject = String(process.env.VAPID_SUBJECT || 'mailto:support@tivoshop.app').trim();
  if (subject && !subject.startsWith('mailto:') && !subject.startsWith('https://')) subject = `mailto:${subject}`;
  if (pub && pub.length < 80) { pub = ''; priv = ''; }

  if ((!pub || !priv) && persistedKeys?.publicKey && persistedKeys?.privateKey && String(persistedKeys.publicKey).length >= 80) {
    pub = String(persistedKeys.publicKey).trim();
    priv = String(persistedKeys.privateKey).trim();
  }

  if (!pub || !priv) {
    try {
      if (fs.existsSync(VAPID_FILE)) {
        const saved = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
        if (saved.publicKey && saved.publicKey.length >= 80 && saved.privateKey) {
          pub = saved.publicKey; priv = saved.privateKey;
        }
      }
    } catch (_) {}
  }

  let freshlyGenerated = false;
  if (!pub || !priv) {
    const keys = webpush.generateVAPIDKeys();
    pub = keys.publicKey; priv = keys.privateKey;
    freshlyGenerated = true;
  }

  try {
    webpush.setVapidDetails(subject, pub, priv);
  } catch (_) {
    const keys = webpush.generateVAPIDKeys();
    pub = keys.publicKey; priv = keys.privateKey;
    freshlyGenerated = true;
    webpush.setVapidDetails('mailto:support@tivoshop.app', pub, priv);
  }

  try {
    fs.mkdirSync(path.dirname(VAPID_FILE), { recursive: true });
    fs.writeFileSync(VAPID_FILE, JSON.stringify({ publicKey: pub, privateKey: priv }, null, 2));
  } catch (_) {}

  vapidConfig = { publicKey: pub, privateKey: priv };
  if ((freshlyGenerated || !persistedKeys?.publicKey) && typeof onGenerated === 'function') {
    try { onGenerated(vapidConfig); } catch (_) {}
  }
  return vapidConfig;
}

function getPublicKey() {
  if (!vapidConfig) initPush();
  return vapidConfig.publicKey;
}

const LOCALIZED_COPY = {
  app_update: {
    my: (c) => ({ title: c.title || `TIVO SHOP v${c.version || ''} အပ်ဒိတ်အသစ်`, body: c.body || c.preview || 'ဗားရှင်းအသစ် ရောက်ရှိပါပြီ — ဝင်ရောက်မြှင့်တင်နိုင်ပါသည်။' }),
    th: (c) => ({ title: c.title || `อัปเดตใหม่ TIVO SHOP v${c.version || ''}`, body: c.body || c.preview || 'มีเวอร์ชันใหม่พร้อมให้อัปเดตแล้ว' }),
    en: (c) => ({ title: c.title || `New Update — TIVO SHOP v${c.version || ''}`, body: c.body || c.preview || 'A new update is ready to install.' }),
  },
  live_started: {
    my: (c) => ({ title: `LIVE စတင်နေပါပြီ — ${c.title || c.matchTitle || 'TIVO SHOP Live'}`, body: `${c.game || 'TIVO Arena'} ကို အခုပဲ တိုက်ရိုက်ဝင်ကြည့်နိုင်ပါပြီ။` }),
    th: (c) => ({ title: `ถ่ายทอดสดเริ่มแล้ว — ${c.title || c.matchTitle || 'TIVO SHOP Live'}`, body: `รับชม ${c.game || 'TIVO Arena'} แบบสดๆ ได้เลยตอนนี้` }),
    en: (c) => ({ title: `LIVE NOW — ${c.title || c.matchTitle || 'TIVO SHOP Live'}`, body: `Watch ${c.game || 'TIVO Arena'} live right now on TIVO SHOP.` }),
  },
  highlight_published: {
    my: (c) => ({ title: `▶ Highlight ဗီဒီယိုအသစ် — ${c.title}`, body: `${c.game || 'Esports'} Highlight အသစ် တင်ပြီးပါပြီ။` }),
    th: (c) => ({ title: `▶ วิดีโอไฮไลท์ใหม่ — ${c.title}`, body: `รับชมไฮไลท์ ${c.game || 'Esports'} ใหม่ได้แล้วตอนนี้` }),
    en: (c) => ({ title: `▶ New Highlight — ${c.title}`, body: `Watch the latest ${c.game || 'Esports'} highlight on TIVO SHOP.` }),
  },
  deposit_approved: {
    my: (c) => ({ title: `ငွေဖြည့်စစ်ဆေးမှု အောင်မြင်ပါပြီ (${c.id})`, body: `TIVO Card ထဲ ${Number(c.amount || 0).toLocaleString()} MMK ဝင်ရောက်ပြီးပါပြီ (လက်ကျန်: ${Number(c.balance || 0).toLocaleString()} MMK)` }),
    th: (c) => ({ title: `เติมเงินสำเร็จ (${c.id})`, body: `เพิ่ม ${Number(c.amount || 0).toLocaleString()} MMK เข้า Wallet แล้ว (คงเหลือ: ${Number(c.balance || 0).toLocaleString()} MMK)` }),
    en: (c) => ({ title: `Deposit Approved (${c.id})`, body: `${Number(c.amount || 0).toLocaleString()} MMK credited to Wallet (Balance: ${Number(c.balance || 0).toLocaleString()} MMK)` }),
  },
  deposit_rejected: {
    my: (c) => ({ title: `ငွေဖြည့်စစ်ဆေးမှု မအောင်မြင်ပါ (${c.id})`, body: `${c.reason || 'ပြေစာမမှန်ကန်ပါ'}` }),
    th: (c) => ({ title: `การเติมเงินถูกปฏิเสธ (${c.id})`, body: `${c.reason || 'สลิปไม่ถูกต้อง'}` }),
    en: (c) => ({ title: `Deposit Verification Failed (${c.id})`, body: `${c.reason || 'Invalid slip'}` }),
  },
  wallet_adjusted: {
    my: (c) => ({ title: c.type === 'CREDIT' ? `ငွေထည့်ပေးပြီးပါပြီ` : `ငွေနှုတ်ယူမှု ပြုလုပ်ထားပါသည်`, body: `${c.type === 'CREDIT' ? '+' : '-'}${Number(c.amount || 0).toLocaleString()} MMK • ${c.note || ''} (လက်ကျန်: ${Number(c.balance || 0).toLocaleString()} MMK)` }),
    th: (c) => ({ title: c.type === 'CREDIT' ? `เพิ่มยอดเงินแล้ว` : `ปรับลดยอดเงิน`, body: `${c.type === 'CREDIT' ? '+' : '-'}${Number(c.amount || 0).toLocaleString()} MMK • ${c.note || ''} (คงเหลือ: ${Number(c.balance || 0).toLocaleString()} MMK)` }),
    en: (c) => ({ title: c.type === 'CREDIT' ? `Wallet Credited` : `Wallet Adjusted`, body: `${c.type === 'CREDIT' ? '+' : '-'}${Number(c.amount || 0).toLocaleString()} MMK • ${c.note || ''} (Balance: ${Number(c.balance || 0).toLocaleString()} MMK)` }),
  },
  order_delivered: {
    my: (c) => ({ title: `ဝယ်ယူမှု အောင်မြင်ပါပြီ (${c.orderId})`, body: `${c.gameName} ${c.packageTitle} ကို ID ${c.gameId} ထဲ ပို့ဆောင်ပြီးပါပြီ။` }),
    th: (c) => ({ title: `คำสั่งซื้อสำเร็จ (${c.orderId})`, body: `ส่ง ${c.packageTitle} สำหรับ ${c.gameName} เข้าไอดี ${c.gameId} เรียบร้อยแล้ว` }),
    en: (c) => ({ title: `Purchase Delivered (${c.orderId})`, body: `${c.packageTitle} for ${c.gameName} sent to ID ${c.gameId}.` }),
  },
  order_rejected: {
    my: (c) => ({ title: `ဝယ်ယူမှု မအောင်မြင်ပါ (${c.orderId})`, body: `${c.reason}` }),
    th: (c) => ({ title: `คำสั่งซื้อไม่สำเร็จ (${c.orderId})`, body: `${c.reason}` }),
    en: (c) => ({ title: `Order Rejected (${c.orderId})`, body: `${c.reason}` }),
  },
  tournament_announced: {
    my: (c) => ({ title: `ပြိုင်ပွဲအသစ် — ${c.title}`, body: `${c.game} • ဆုကြေး ${c.prize} • အခုပဲ ဖောင်တင်နိုင်ပါပြီ။` }),
    th: (c) => ({ title: `ทัวร์นาเมนต์ใหม่ — ${c.title}`, body: `${c.game} • รางวัล ${c.prize} • เปิดรับสมัครแล้ว` }),
    en: (c) => ({ title: `New Tournament — ${c.title}`, body: `${c.game} • Prize Pool: ${c.prize}` }),
  },
  tournament_approved: {
    my: (c) => ({ title: `ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီး #${c.regCode || ''} — ${c.squadName}`, body: `${c.tournamentTitle} အတွက် Group လင့်ခ်နှင့် တရားဝင်လင့်ခ်များ ရောက်ရှိပါပြီ။` }),
    th: (c) => ({ title: `อนุมัติการสมัครแข่งขัน #${c.regCode || ''} — ${c.squadName}`, body: `แตะเพื่อดูลิงก์ทางการ ${c.tournamentTitle}` }),
    en: (c) => ({ title: `Tournament Approved #${c.regCode || ''} — ${c.squadName}`, body: `Tap to open official links for ${c.tournamentTitle}.` }),
  },
  tournament_rejected: {
    my: (c) => ({ title: `ပြိုင်ပွဲစာရင်း မအောင်မြင်ပါ #${c.regCode || ''}`, body: `${c.squadName}: ${c.reason}` }),
    th: (c) => ({ title: `การสมัครไม่ผ่าน #${c.regCode || ''}`, body: `${c.squadName}: ${c.reason}` }),
    en: (c) => ({ title: `Registration Declined #${c.regCode || ''}`, body: `${c.squadName}: ${c.reason}` }),
  },
  wager_update: {
    my: (c) => ({ title: `ကြေးပွဲ သတိပေးချက် — ${c.game} (${c.mode})`, body: `${c.preview}` }),
    th: (c) => ({ title: `อัปเดตแมตช์เดิมพัน — ${c.game} (${c.mode})`, body: `${c.preview}` }),
    en: (c) => ({ title: `Wager Match Update — ${c.game} (${c.mode})`, body: `${c.preview}` }),
  },
  support_reply: {
    my: (c) => ({ title: `TIVO SHOP Support`, body: `${c.preview}` }),
    th: (c) => ({ title: `ทีมงาน TIVO SHOP`, body: `${c.preview}` }),
    en: (c) => ({ title: `TIVO SHOP Official`, body: `${c.preview}` }),
  },
};

function buildLocalizedPayload(eventType, lang, ctx = {}, url = '/', tag = '', externalUrl = '') {
  const normLang = lang === 'th' ? 'th' : lang === 'en' ? 'en' : 'my';
  const builder = LOCALIZED_COPY[eventType]?.[normLang] || LOCALIZED_COPY[eventType]?.en;
  const msg = builder ? builder(ctx) : { title: ctx.title || 'TIVO SHOP', body: ctx.body || ctx.preview || '' };
  return JSON.stringify({
    title: msg.title,
    body: msg.body,
    icon: '/assets/images/icon-192.png',
    badge: '/assets/images/icon-192.png',
    url: url || '/',
    externalUrl: externalUrl || '',
    tag: tag || `${eventType}-${Date.now()}`,
    requireInteraction: true,
    vibrate: [200, 80, 200, 80, 260],
  });
}

async function sendPushToSubscriptions(subscriptions, payloadFn, onRemoveEndpoint) {
  if (!vapidConfig) initPush();
  let sent = 0;
  for (const subRecord of subscriptions) {
    if (!subRecord?.subscription?.endpoint) continue;
    try {
      const payload = typeof payloadFn === 'function' ? payloadFn(subRecord) : JSON.stringify(payloadFn);
      if (!payload) continue;
      await webpush.sendNotification(subRecord.subscription, payload, { TTL: 86400, urgency: 'high' });
      sent += 1;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        onRemoveEndpoint && onRemoveEndpoint(subRecord.subscription.endpoint);
      }
    }
  }
  return sent;
}

module.exports = { initPush, getPublicKey, buildLocalizedPayload, sendPushToSubscriptions };
