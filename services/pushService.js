const fs = require('fs');
const path = require('path');
const webpush = require('web-push');

const VAPID_FILE = path.join(__dirname, '..', 'data', 'vapid.json');

let vapidConfig = null;

function initPush() {
  let pub = process.env.VAPID_PUBLIC_KEY;
  let priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@tcggameshop.com';

  if (!pub || !priv) {
    try {
      if (fs.existsSync(VAPID_FILE)) {
        const saved = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
        pub = saved.publicKey;
        priv = saved.privateKey;
      }
    } catch (_) {}
  }

  if (!pub || !priv) {
    const keys = webpush.generateVAPIDKeys();
    pub = keys.publicKey;
    priv = keys.privateKey;
    fs.mkdirSync(path.dirname(VAPID_FILE), { recursive: true });
    fs.writeFileSync(VAPID_FILE, JSON.stringify({ publicKey: pub, privateKey: priv }, null, 2));
  }

  webpush.setVapidDetails(subject, pub, priv);
  vapidConfig = { publicKey: pub, privateKey: priv };
  return vapidConfig;
}

function getPublicKey() {
  if (!vapidConfig) initPush();
  return vapidConfig.publicKey;
}

const LOCALIZED_COPY = {
  live_started: {
    my: (ctx) => ({
      title: `LIVE စတင်နေပါပြီ — ${ctx.teamA} vs ${ctx.teamB}`,
      body: `${ctx.game} (${ctx.matchTitle}) ကို TIVO Live Arena တွင် တိုက်ရိုက်ဝင်ကြည့်နိုင်ပါပြီ။`,
    }),
    th: (ctx) => ({
      title: `ถ่ายทอดสดเริ่มแล้ว — ${ctx.teamA} vs ${ctx.teamB}`,
      body: `รับชม ${ctx.game} (${ctx.matchTitle}) แบบสดๆ ได้ที่ TIVO Live Arena`,
    }),
    en: (ctx) => ({
      title: `LIVE NOW — ${ctx.teamA} vs ${ctx.teamB}`,
      body: `Watch ${ctx.game} (${ctx.matchTitle}) live on TIVO Live Arena.`,
    }),
  },
  order_delivered: {
    my: (ctx) => ({
      title: `အော်ဒါ ${ctx.orderId} အောင်မြင်ပါပြီ`,
      body: `${ctx.gameName} ${ctx.packageTitle} ကို ID ${ctx.gameId} ထဲ ပို့ဆောင်ပြီးပါပြီ။`,
    }),
    th: (ctx) => ({
      title: `คำสั่งซื้อ ${ctx.orderId} สำเร็จแล้ว`,
      body: `ส่ง ${ctx.packageTitle} สำหรับ ${ctx.gameName} เข้าไอดี ${ctx.gameId} เรียบร้อยแล้ว`,
    }),
    en: (ctx) => ({
      title: `Order ${ctx.orderId} Delivered`,
      body: `${ctx.packageTitle} for ${ctx.gameName} has been sent to ID ${ctx.gameId}.`,
    }),
  },
  order_rejected: {
    my: (ctx) => ({
      title: `အော်ဒါ ${ctx.orderId} ပယ်ချခံရပါသည်`,
      body: `${ctx.reason}`,
    }),
    th: (ctx) => ({
      title: `คำสั่งซื้อ ${ctx.orderId} ถูกปฏิเสธ`,
      body: `${ctx.reason}`,
    }),
    en: (ctx) => ({
      title: `Order ${ctx.orderId} Rejected`,
      body: `${ctx.reason}`,
    }),
  },
  tournament_announced: {
    my: (ctx) => ({
      title: `ပြိုင်ပွဲအသစ် ကြေညာလိုက်ပါပြီ — ${ctx.title}`,
      body: `${ctx.game} • ဆုကြေး ${ctx.prize} • အခုပဲ ဖောင်တင်စာရင်းသွင်းနိုင်ပါပြီ။`,
    }),
    th: (ctx) => ({
      title: `ประกาศทัวร์นาเมนต์ใหม่ — ${ctx.title}`,
      body: `${ctx.game} • รางวัล ${ctx.prize} • เปิดรับสมัครแล้วตอนนี้`,
    }),
    en: (ctx) => ({
      title: `New Tournament Open — ${ctx.title}`,
      body: `${ctx.game} • Prize Pool: ${ctx.prize} • Register your squad now.`,
    }),
  },
  support_reply: {
    my: (ctx) => ({
      title: `TIVO ဝန်ဆောင်မှုအဖွဲ့မှ အကြောင်းပြန်ထားပါသည်`,
      body: `${ctx.preview}`,
    }),
    th: (ctx) => ({
      title: `ทีมงาน TIVO ตอบกลับข้อความของคุณแล้ว`,
      body: `${ctx.preview}`,
    }),
    en: (ctx) => ({
      title: `New Reply from TIVO Support Team`,
      body: `${ctx.preview}`,
    }),
  },
};

function buildLocalizedPayload(eventType, lang, ctx, url, tag) {
  const normLang = lang === 'th' ? 'th' : lang === 'en' ? 'en' : 'my';
  const builder = LOCALIZED_COPY[eventType]?.[normLang] || LOCALIZED_COPY[eventType]?.en;
  const msg = builder ? builder(ctx) : { title: ctx.title || 'TIVO Gaming Shop', body: ctx.body || '' };
  return JSON.stringify({
    title: msg.title,
    body: msg.body,
    icon: '/assets/images/tivo-logo.svg',
    badge: '/assets/images/tivo-logo.svg',
    url: url || '/',
    tag: tag || eventType,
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
      await webpush.sendNotification(subRecord.subscription, payload);
      sent += 1;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        onRemoveEndpoint && onRemoveEndpoint(subRecord.subscription.endpoint);
      }
    }
  }
  return sent;
}

module.exports = {
  initPush,
  getPublicKey,
  buildLocalizedPayload,
  sendPushToSubscriptions,
};
