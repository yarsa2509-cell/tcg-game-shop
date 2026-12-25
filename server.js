require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');

const { validateOrderSubmission } = require('./services/paymentVerifier');
const { deliverTopUpOrder } = require('./services/topupSupplier');
const { generateSupportReply } = require('./services/groqAi');
const pushService = require('./services/pushService');
const multistreamRelay = require('./services/multistreamRelay');
const {
  syncAllOfficialAssets,
  loadManifest,
  saveManifest,
  downloadImageToFile,
  OFFICIAL_APPS,
  OFFICIAL_CURRENCIES,
} = require('./scripts/sync-official-assets');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || '25092026';
const STARTED_AT = Date.now();
const SESSION_DAYS = 90;

pushService.initPush();

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DEFAULT_DB = {
  runtimeSettings: {
    groqApiKey: process.env.GROQ_API_KEY || '',
    groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    supplierMode: process.env.SUPPLIER_MODE || 'manual_verified',
    supplierProvider: process.env.SUPPLIER_PROVIDER || 'custom',
    supplierApiUrl: process.env.SUPPLIER_API_URL || '',
    supplierApiKey: process.env.SUPPLIER_API_KEY || '',
    supplierApiSecret: process.env.SUPPLIER_API_SECRET || '',
    supplierUserId: process.env.SUPPLIER_USER_ID || '',
    remotePairToken: crypto.randomBytes(6).toString('hex').toUpperCase(),
  },
  banks: [
    {
      key: 'kbzpay',
      name: 'KBZPay',
      logo: '/assets/images/bank-kbzpay.png',
      accountName: 'TCG GAME SHOP',
      accountNumber: '09-778899001',
      note: 'ငွေလွှဲမှတ်ချက်တွင် Game ID ထည့်ရေးပေးပါ',
    },
    {
      key: 'wavepay',
      name: 'WavePay',
      logo: '/assets/images/bank-wavepay.png',
      accountName: 'TCG GAME SHOP',
      accountNumber: '09-965544332',
      note: 'WavePay Account မှတိုက်ရိုက်လွှဲပြီး Transaction ID ထည့်ပါ',
    },
    {
      key: 'ayapay',
      name: 'AYA Pay',
      logo: '/assets/images/bank-ayapay.png',
      accountName: 'TCG ESPORTS CO.',
      accountNumber: '09-421100889',
      note: 'AYA Pay / AYA Mobile Banking လက်ခံသည်',
    },
    {
      key: 'cbpay',
      name: 'CB Pay',
      logo: '/assets/images/bank-cbpay.png',
      accountName: 'TCG GAME SHOP',
      accountNumber: '0018-6005-0009-4421',
      note: 'CB Pay / CB Bank Transfer',
    },
  ],
  games: [
    {
      key: 'mlbb',
      name: 'Mobile Legends: Bang Bang',
      shortName: 'MLBB',
      subtitle: 'Official Direct Diamonds',
      logo: '/assets/images/game-mlbb.png',
      heroIcon: '/assets/images/item-dia-single.png',
      currencyName: 'Diamonds',
      requiresServerId: true,
      idPlaceholder: '123456789',
      serverPlaceholder: '1234',
      packages: [
        { id: 'ml-wkp', supplierSku: 'mlbb_weekly_pass', title: 'Weekly Diamond Pass', amount: '220 Dia Value', bonus: '7-Day Instant Pass', priceMmk: 7200, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-weekly-pass.png' },
        { id: 'ml-86', supplierSku: 'mlbb_86', title: '86 Diamonds', amount: '78 + 8 Bonus', bonus: 'Instant Auto', priceMmk: 5600, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-single.png' },
        { id: 'ml-172', supplierSku: 'mlbb_172', title: '172 Diamonds', amount: '156 + 16 Bonus', bonus: 'Most Popular', priceMmk: 11100, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-dia-small.png' },
        { id: 'ml-257', supplierSku: 'mlbb_257', title: '257 Diamonds', amount: '234 + 23 Bonus', bonus: 'Instant Auto', priceMmk: 16500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-small.png' },
        { id: 'ml-344', supplierSku: 'mlbb_344', title: '344 Diamonds', amount: '312 + 32 Bonus', bonus: 'Fast Delivery', priceMmk: 22000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-514', supplierSku: 'mlbb_514', title: '514 Diamonds', amount: '468 + 46 Bonus', bonus: 'Instant Auto', priceMmk: 32900, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-706', supplierSku: 'mlbb_706', title: '706 Diamonds', amount: '625 + 81 Bonus', bonus: 'Promo Discount', priceMmk: 46800, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-1412', supplierSku: 'mlbb_1412', title: '1,412 Diamonds', amount: '1,250 + 162 Bonus', bonus: 'Best Value Pack', priceMmk: 88500, discountPct: 0, badge: 'BEST VALUE', badgeTone: 'blue', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-2195', supplierSku: 'mlbb_2195', title: '2,195 Diamonds', amount: '1,860 + 335 Bonus', bonus: 'VIP Rate', priceMmk: 136000, discountPct: 0, badge: 'PRO', badgeTone: 'gold', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-3688', supplierSku: 'mlbb_3688', title: '3,688 Diamonds', amount: '3,099 + 589 Bonus', bonus: 'Bulk Savings', priceMmk: 228000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-5532', supplierSku: 'mlbb_5532', title: '5,532 Diamonds', amount: '4,649 + 883 Bonus', bonus: 'Max Tier Pack', priceMmk: 340000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-twi', supplierSku: 'mlbb_twilight', title: 'Twilight Pass', amount: 'Permanent Unlock', bonus: 'Official Pass', priceMmk: 36500, discountPct: 0, badge: 'PASS', badgeTone: 'blue', icon: '/assets/images/item-weekly-pass.png' },
      ],
    },
    {
      key: 'pubg',
      name: 'PUBG Mobile',
      shortName: 'PUBG',
      subtitle: 'Global Unknown Cash (UC)',
      logo: '/assets/images/game-pubg.png',
      heroIcon: '/assets/images/item-uc-small.png',
      currencyName: 'UC',
      requiresServerId: false,
      idPlaceholder: '5123456789',
      serverPlaceholder: '',
      packages: [
        { id: 'pubg-60', supplierSku: 'pubg_60', title: '60 UC', amount: '60 UC Global', bonus: 'Instant Auto', priceMmk: 3800, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-uc-small.png' },
        { id: 'pubg-325', supplierSku: 'pubg_325', title: '325 UC', amount: '300 + 25 Bonus', bonus: 'Royale Starter', priceMmk: 18900, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-uc-small.png' },
        { id: 'pubg-660', supplierSku: 'pubg_660', title: '660 UC', amount: '600 + 60 Bonus', bonus: 'Royale Pass', priceMmk: 37500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-1800', supplierSku: 'pubg_1800', title: '1,800 UC', amount: '1,500 + 300 Bonus', bonus: 'Popular Bundle', priceMmk: 94500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-3850', supplierSku: 'pubg_3850', title: '3,850 UC', amount: '3,000 + 850 Bonus', bonus: 'Promo Discount', priceMmk: 198000, discountPct: 6, badge: '-6% OFF', badgeTone: 'red', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-8100', supplierSku: 'pubg_8100', title: '8,100 UC', amount: '6,000 + 2,100 Bonus', bonus: 'Pro Squad Pack', priceMmk: 368000, discountPct: 0, badge: 'BEST VALUE', badgeTone: 'gold', icon: '/assets/images/item-uc-large.png' },
      ],
    },
    {
      key: 'freefire',
      name: 'Garena Free Fire',
      shortName: 'Free Fire',
      subtitle: 'Official Direct Diamonds',
      logo: '/assets/images/game-freefire.png',
      heroIcon: '/assets/images/item-ff-dia-small.png',
      currencyName: 'Diamonds',
      requiresServerId: false,
      idPlaceholder: '2145678901',
      serverPlaceholder: '',
      packages: [
        { id: 'ff-wkm', supplierSku: 'ff_weekly', title: 'Weekly Membership', amount: '450 Dia Value', bonus: 'Daily Claim', priceMmk: 6800, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-weekly-pass.png' },
        { id: 'ff-100', supplierSku: 'ff_100', title: '100 Diamonds', amount: '100 + 10 Bonus', bonus: 'Instant Auto', priceMmk: 3900, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-ff-dia-small.png' },
        { id: 'ff-310', supplierSku: 'ff_310', title: '310 Diamonds', amount: '310 + 31 Bonus', bonus: 'Instant Auto', priceMmk: 11500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-ff-dia-small.png' },
        { id: 'ff-520', supplierSku: 'ff_520', title: '520 Diamonds', amount: '520 + 52 Bonus', bonus: 'Most Popular', priceMmk: 19200, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-1060', supplierSku: 'ff_1060', title: '1,060 Diamonds', amount: '1,060 + 106 Bonus', bonus: 'Promo Discount', priceMmk: 40200, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-2180', supplierSku: 'ff_2180', title: '2,180 Diamonds', amount: '2,180 + 218 Bonus', bonus: 'Best Value', priceMmk: 76500, discountPct: 0, badge: 'BEST VALUE', badgeTone: 'gold', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-5600', supplierSku: 'ff_5600', title: '5,600 Diamonds', amount: '5,600 + 560 Bonus', bonus: 'Max Pack', priceMmk: 192000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-mth', supplierSku: 'ff_monthly', title: 'Monthly Membership', amount: '2,600 Dia Value', bonus: 'Official Pass', priceMmk: 32500, discountPct: 0, badge: 'PASS', badgeTone: 'blue', icon: '/assets/images/item-weekly-pass.png' },
      ],
    },
  ],
  liveMatch: {
    isLive: false,
    game: 'Mobile Legends: Bang Bang',
    matchTitle: 'TCG CHAMPIONSHIP SERIES — GRAND SHOWMATCH',
    formatLabel: '5v5 • BO3 • OFFICIAL MATCH',
    modeLabel: '5v5 • Live Broadcast',
    qualityLabel: '1080p60',
    streamUrl: '',
    streamType: 'hls', // hls | youtube | facebook | tiktok | iframe
    teamA: { name: 'YANGON ALPHA', logo: '/assets/images/team-alpha.png', score: 0 },
    teamB: { name: 'MANDALAY OMEGA', logo: '/assets/images/team-omega.png', score: 0 },
    likes: 0,
    multistream: {
      youtube: { enabled: false, serverUrl: 'rtmp://a.rtmp.youtube.com/live2/', streamKey: '' },
      facebook: { enabled: false, serverUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/', streamKey: '' },
      tiktok: { enabled: false, serverUrl: '', streamKey: '' },
    },
    adBanner: {
      title: 'TCG OFFICIAL TOP-UP',
      subtitle: '24/7 Verified Diamonds & UC • Instant In-Game Delivery • KBZPay • WavePay • AYA Pay',
      ctaText: 'TOP-UP NOW',
      ctaUrl: '/',
    },
    updatedAt: new Date().toISOString(),
  },
  // Tournaments: Only shown to users when Admin marks active: true!
  tournaments: [],
  registrations: [],
  orders: [],
  users: [],
  sessions: [],
  pushSubscriptions: [],
  supportThreads: [],
  comments: [
    {
      id: 'c-init-1',
      userId: 'TCG-DESK',
      userName: 'TCG Broadcast Desk',
      avatar: '/assets/images/tcg-emblem-blue.png',
      text: 'TCG Live Arena မှ ကြိုဆိုပါတယ်။ ယဉ်ကျေးစွာ အားပေးမှတ်ချက်ပြုကြပါရန် မေတ္တာရပ်ခံအပ်ပါသည်။',
      createdAt: new Date().toISOString(),
    },
  ],
  reports: [],
  bans: [],
  highlights: [
    {
      id: 'hl-1',
      type: 'highlight',
      game: 'MLBB',
      title: 'Lancelot 1v5 Savage Clutch — TCG Championship Semi-Final',
      summary: 'Lord Fight အတွင်း နောက်ဆုံးစက္ကန့်အလိုတွင် Lancelot ၏ အကောင်းဆုံး Savage ဖြတ်တိုက်မှု Highlight ဗီဒီယို။',
      videoUrl: '',
      thumbnail: '/assets/images/live-stage-bg.jpg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'news-1',
      type: 'news',
      game: 'MLBB',
      title: 'TCG Esports Official Broadcast & Auto Top-Up v4.0 စတင်အသုံးပြုနိုင်ပြီ',
      summary: 'YouTube, Facebook, TikTok Live ချိတ်ဆက်မှု၊ ပြိုင်ပွဲစာရင်းသွင်းမှုနှင့် Groq AI 24/7 Support စနစ်အသစ် ပါဝင်လာပါပြီ။',
      videoUrl: '',
      thumbnail: '/assets/images/live-stage-bg.jpg',
      createdAt: new Date().toISOString(),
    },
  ],
  systemLogs: [
    { id: 'log-init', level: 'INFO', event: 'TCG Game Shop v4.0 Enterprise Server initialized', createdAt: new Date().toISOString() },
  ],
};

function loadDB() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      const merged = { ...DEFAULT_DB, ...raw };
      merged.runtimeSettings = { ...DEFAULT_DB.runtimeSettings, ...(raw.runtimeSettings || {}) };
      merged.liveMatch = { ...DEFAULT_DB.liveMatch, ...(raw.liveMatch || {}) };
      merged.liveMatch.multistream = {
        ...DEFAULT_DB.liveMatch.multistream,
        ...(raw.liveMatch?.multistream || {}),
      };
      return merged;
    }
  } catch (e) {
    console.error('DB load fallback:', e.message);
  }
  saveDB(DEFAULT_DB);
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

function saveDB(dbData) {
  fs.writeFileSync(DB_PATH, JSON.stringify(dbData, null, 2), 'utf8');
}

let db = loadDB();

function addLog(level, event) {
  db.systemLogs.unshift({
    id: `log-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    level,
    event,
    createdAt: new Date().toISOString(),
  });
  if (db.systemLogs.length > 250) db.systemLogs = db.systemLogs.slice(0, 250);
}

function saveBase64Image(base64Str, prefix) {
  if (!base64Str || !base64Str.startsWith('data:image/')) return null;
  const match = base64Str.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,(.+)$/i);
  if (!match) return null;
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase().replace('+xml', '');
  const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
  const filePath = path.join(UPLOAD_DIR, filename);
  fs.writeFileSync(filePath, Buffer.from(match[2], 'base64'));
  return `/uploads/${filename}`;
}

function calcFinalPrice(pkg) {
  const base = Math.max(0, Number(pkg.priceMmk) || 0);
  const disc = Math.min(80, Math.max(0, Number(pkg.discountPct) || 0));
  return disc > 0 ? Math.round(base * (1 - disc / 100)) : base;
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, ...safe } = u;
  return safe;
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  db.sessions.push({ token, userId, expiresAt, createdAt: new Date().toISOString() });
  // Prune expired sessions
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  return { token, expiresAt };
}

function getAuthUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : req.query.token || '';
  if (!token) return null;
  const sess = db.sessions.find((s) => s.token === token && new Date(s.expiresAt).getTime() > Date.now());
  if (!sess) return null;
  return db.users.find((u) => u.userId === sess.userId) || null;
}

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  const remoteToken = req.headers['x-remote-token'] || req.query.remote;
  if (String(pin) === String(ADMIN_PIN)) return next();
  if (remoteToken && String(remoteToken).toUpperCase() === String(db.runtimeSettings.remotePairToken).toUpperCase()) {
    req.isRemoteController = true;
    return next();
  }
  return res.status(401).json({ ok: false, error: 'Admin Security PIN မမှန်ကန်ပါ။' });
}

function getActiveBan(userId) {
  if (!userId) return null;
  const now = Date.now();
  db.bans = db.bans.filter((b) => b.permanent || (b.expiresAt && new Date(b.expiresAt).getTime() > now));
  return db.bans.find((b) => b.userId === userId) || null;
}

const BLOCKED_WORDS = ['fuck', 'shit', 'bitch', 'scam', 'လီး', 'စောက်', 'ဖာသည်', 'ခွေးမသား'];
function containsAbuse(text) {
  const lower = String(text || '').toLowerCase();
  return BLOCKED_WORDS.some((w) => lower.includes(w));
}

function removeDeadPushEndpoint(endpoint) {
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.subscription?.endpoint !== endpoint);
  saveDB(db);
}

async function notifyAdminsPush({ title, body, url = '/admin.html', tag = 'tcg-admin' }) {
  const adminSubs = db.pushSubscriptions.filter((s) => s.role === 'admin' && s.prefs?.enabled !== false);
  if (!adminSubs.length) return 0;
  return pushService.sendPushToSubscriptions(
    adminSubs,
    { title, body, icon: '/assets/images/tcg-emblem-blue.png', url, tag },
    removeDeadPushEndpoint
  );
}

async function notifyUsersPush({ eventType, prefKey, targetUserId = null, ctx = {}, url = '/' }) {
  const userSubs = db.pushSubscriptions.filter((s) => {
    if (s.role !== 'user') return false;
    if (s.prefs?.enabled === false) return false;
    if (prefKey && s.prefs?.[prefKey] === false) return false;
    if (targetUserId && s.userId !== targetUserId) return false;
    return true;
  });
  if (!userSubs.length) return 0;
  return pushService.sendPushToSubscriptions(
    userSubs,
    (sub) => pushService.buildLocalizedPayload(eventType, sub.lang || 'my', ctx, url, `${eventType}-${Date.now()}`),
    removeDeadPushEndpoint
  );
}

function withAssetVersion(url, v) {
  if (!url || !url.startsWith('/assets/images/')) return url;
  return `${url.split('?')[0]}?v=${v}`;
}

// ---------------------------------------------------------
// AUTHENTICATION APIs (Gmail + Password, Google Login, Persistent 90-day Sessions, Password Change, Logout)
// ---------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  const { name, email, phone, password, lang } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ ok: false, error: 'အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ။' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ ok: false, error: 'Gmail / Email လိပ်စာ မှန်ကန်စွာ ထည့်ပါ။' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ ok: false, error: 'Password အနည်းဆုံး ၆ လုံး သတ်မှတ်ပါ။' });
  }
  if (db.users.find((u) => u.email === cleanEmail)) {
    return res.status(409).json({ ok: false, error: 'ဤ Gmail ဖြင့် အကောင့်ဖွင့်ပြီးသား ဖြစ်နေပါသည်။ Login ဝင်ပေးပါ။' });
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const user = {
    userId: `TCG-${Math.floor(100000 + Math.random() * 900000)}`,
    name: String(name).trim(),
    email: cleanEmail,
    phone: String(phone || '').trim(),
    passwordHash,
    authProvider: 'email',
    avatar: '/assets/images/tcg-emblem-blue.png',
    mlbbId: '',
    mlbbServer: '',
    pubgId: '',
    ffId: '',
    lang: lang || 'my',
    notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.users.unshift(user);
  const sess = createSession(user.userId);
  addLog('INFO', `New Member Registered: ${user.name} (${user.email})`);
  saveDB(db);
  res.json({ ok: true, token: sess.token, expiresAt: sess.expiresAt, user: sanitizeUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user || !user.passwordHash) {
    return res.status(401).json({ ok: false, error: 'Gmail သို့မဟုတ် Password မှားယွင်းနေပါသည်။' });
  }
  const match = await bcrypt.compare(String(password || ''), user.passwordHash);
  if (!match) {
    return res.status(401).json({ ok: false, error: 'Gmail သို့မဟုတ် Password မှားယွင်းနေပါသည်။' });
  }
  const sess = createSession(user.userId);
  saveDB(db);
  res.json({ ok: true, token: sess.token, expiresAt: sess.expiresAt, user: sanitizeUser(user) });
});

app.post('/api/auth/google', async (req, res) => {
  const { credential } = req.body || {};
  if (!credential) return res.status(400).json({ ok: false, error: 'Google credential missing' });

  try {
    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verifyRes.ok) return res.status(401).json({ ok: false, error: 'Google Login token မမှန်ကန်ပါ။' });
    const g = await verifyRes.json();
    const expectedAud = db.runtimeSettings.googleClientId || process.env.GOOGLE_CLIENT_ID;
    if (expectedAud && g.aud !== expectedAud) {
      return res.status(401).json({ ok: false, error: 'Google Client ID mismatch' });
    }
    const email = String(g.email || '').toLowerCase();
    let user = db.users.find((u) => u.email === email);
    if (!user) {
      user = {
        userId: `TCG-${Math.floor(100000 + Math.random() * 900000)}`,
        name: g.name || email.split('@')[0],
        email,
        phone: '',
        passwordHash: '',
        authProvider: 'google',
        avatar: g.picture || '/assets/images/tcg-emblem-blue.png',
        mlbbId: '',
        mlbbServer: '',
        pubgId: '',
        ffId: '',
        lang: 'my',
        notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.users.unshift(user);
      addLog('INFO', `New Google Sign-In Member: ${user.name} (${user.email})`);
    }
    const sess = createSession(user.userId);
    saveDB(db);
    res.json({ ok: true, token: sess.token, expiresAt: sess.expiresAt, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ ok: false, error: `Google Login Error: ${err.message}` });
  }
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Not logged in' });
  res.json({ ok: true, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token) {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    saveDB(db);
  }
  res.json({ ok: true });
});

app.post('/api/auth/change-password', async (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'အကောင့်အရင်ဝင်ထားရန် လိုအပ်ပါသည်။' });
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ ok: false, error: 'Password အသစ် အနည်းဆုံး ၆ လုံး ရှိရပါမည်။' });
  }
  if (user.passwordHash) {
    const ok = await bcrypt.compare(String(currentPassword || ''), user.passwordHash);
    if (!ok) return res.status(400).json({ ok: false, error: 'လက်ရှိ Password မှားယွင်းနေပါသည်။' });
  }
  user.passwordHash = await bcrypt.hash(String(newPassword), 10);
  user.updatedAt = new Date().toISOString();
  saveDB(db);
  res.json({ ok: true, message: 'Password ပြောင်းလဲပြီးပါပြီ။' });
});

app.post('/api/profile', (req, res) => {
  const authUser = getAuthUser(req);
  const { userId, name, phone, avatarBase64, mlbbId, mlbbServer, pubgId, ffId, lang, notifyPrefs } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ ok: false, error: 'အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ။' });
  }

  let profile = authUser || (userId ? db.users.find((u) => u.userId === userId) : null);
  const savedAvatar = avatarBase64 ? saveBase64Image(avatarBase64, 'avatar') : null;

  if (!profile) {
    profile = {
      userId: `TCG-${Math.floor(100000 + Math.random() * 900000)}`,
      name: String(name).trim(),
      email: '',
      phone: String(phone || '').trim(),
      avatar: savedAvatar || '/assets/images/tcg-emblem-blue.png',
      mlbbId: String(mlbbId || '').trim(),
      mlbbServer: String(mlbbServer || '').trim(),
      pubgId: String(pubgId || '').trim(),
      ffId: String(ffId || '').trim(),
      lang: lang || 'my',
      notifyPrefs: notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.users.unshift(profile);
  } else {
    profile.name = String(name).trim();
    if (phone !== undefined) profile.phone = String(phone).trim();
    if (savedAvatar) profile.avatar = savedAvatar;
    if (mlbbId !== undefined) profile.mlbbId = String(mlbbId).trim();
    if (mlbbServer !== undefined) profile.mlbbServer = String(mlbbServer).trim();
    if (pubgId !== undefined) profile.pubgId = String(pubgId).trim();
    if (ffId !== undefined) profile.ffId = String(ffId).trim();
    if (lang) profile.lang = lang;
    if (notifyPrefs) profile.notifyPrefs = { ...(profile.notifyPrefs || {}), ...notifyPrefs };
    profile.updatedAt = new Date().toISOString();
  }

  // Sync user's push subscription preferences too
  db.pushSubscriptions.forEach((s) => {
    if (s.userId === profile.userId) {
      if (lang) s.lang = lang;
      if (notifyPrefs) s.prefs = { ...(s.prefs || {}), ...notifyPrefs };
    }
  });

  saveDB(db);
  res.json({ ok: true, profile: sanitizeUser(profile) });
});

// ---------------------------------------------------------
// PUSH NOTIFICATION APIs (Works even when Website/App is Closed!)
// ---------------------------------------------------------
app.get('/api/push/vapid-public-key', (req, res) => {
  res.json({ ok: true, publicKey: pushService.getPublicKey() });
});

app.post('/api/push/subscribe', (req, res) => {
  const { subscription, role, userId, lang, prefs, adminPin } = req.body || {};
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ ok: false, error: 'Invalid Push Subscription' });
  }
  const actualRole = role === 'admin' && String(adminPin) === String(ADMIN_PIN) ? 'admin' : 'user';
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.subscription?.endpoint !== subscription.endpoint);
  db.pushSubscriptions.push({
    role: actualRole,
    userId: userId || 'GUEST',
    lang: lang || 'my',
    prefs: prefs || { enabled: true, live: true, orders: true, tournaments: true },
    subscription,
    updatedAt: new Date().toISOString(),
  });
  saveDB(db);
  res.json({ ok: true, role: actualRole });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const { endpoint } = req.body || {};
  if (endpoint) {
    db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.subscription?.endpoint !== endpoint);
    saveDB(db);
  }
  res.json({ ok: true });
});

app.post('/api/push/test', async (req, res) => {
  const { endpoint, lang } = req.body || {};
  const sub = db.pushSubscriptions.find((s) => s.subscription?.endpoint === endpoint);
  if (!sub) return res.status(404).json({ ok: false, error: 'Notification Subscription မဖွင့်ရသေးပါ။' });
  const l = lang || sub.lang || 'my';
  const msg =
    l === 'th'
      ? { title: 'TCG Game Shop ทดสอบการแจ้งเตือน', body: 'ระบบแจ้งเตือนทำงานปกติ แม้ปิดเว็บไซต์หรือแอปแล้ว' }
      : l === 'en'
      ? { title: 'TCG Push Notifications Active', body: 'You will receive Live, Order & Tournament alerts even when closed.' }
      : { title: 'TCG Notification အောင်မြင်စွာ ဖွင့်ထားပါပြီ', body: 'Website/App ပိတ်ထားလည်း Live နှင့် အော်ဒါသတိပေးချက်များ ရရှိပါမည်။' };
  const sent = await pushService.sendPushToSubscriptions([sub], { ...msg, url: '/' }, removeDeadPushEndpoint);
  res.json({ ok: sent > 0 });
});

// ---------------------------------------------------------
// PUBLIC STORE, LIVE, TOURNAMENTS, HIGHLIGHTS & SUPPORT APIs
// ---------------------------------------------------------
app.get('/api/bootstrap', (req, res) => {
  const m = loadManifest();
  const v = m.version || 1;
  const games = db.games.map((g) => ({
    ...g,
    logo: withAssetVersion(g.logo, v),
    heroIcon: withAssetVersion(g.heroIcon, v),
    packages: g.packages.map((p) => ({
      ...p,
      icon: withAssetVersion(p.icon, v),
      finalPriceMmk: calcFinalPrice(p),
    })),
  }));
  const banks = db.banks.map((b) => ({ ...b, logo: withAssetVersion(b.logo, v) }));
  const activeTournaments = db.tournaments.filter((t) => t.active);

  res.json({
    ok: true,
    assetVersion: v,
    googleClientId: db.runtimeSettings.googleClientId || process.env.GOOGLE_CLIENT_ID || '',
    games,
    banks,
    liveMatch: db.liveMatch,
    activeTournamentsCount: activeTournaments.length,
    highlights: db.highlights,
    viewerCount: liveViewerSockets.size,
  });
});

app.post('/api/verify-id', (req, res) => {
  const { gameKey, gameId, serverId } = req.body || {};
  const cleanId = String(gameId || '').trim();
  if (cleanId.length < 4) return res.status(400).json({ ok: false, error: 'Game ID အနည်းဆုံး ၄ လုံး ထည့်ပါ။' });
  if (gameKey === 'mlbb' && String(serverId || '').trim().length < 3) {
    return res.status(400).json({ ok: false, error: 'MLBB Server / Zone ID ထည့်ပါ။' });
  }
  const tag = gameKey === 'mlbb' ? `${cleanId} (${serverId})` : cleanId;
  res.json({ ok: true, verified: true, displayTag: tag, statusText: `ID Verified • Player ${tag}` });
});

app.post('/api/orders', async (req, res) => {
  const { gameKey, gameId, serverId, packageId, bankKey, txnId, senderName, slipBase64, userId } = req.body || {};
  const authUser = getAuthUser(req);
  const game = db.games.find((g) => g.key === gameKey);
  if (!game) return res.status(400).json({ ok: false, error: 'ဂိမ်းရွေးချယ်မှု မမှန်ကန်ပါ။' });
  const pkg = game.packages.find((p) => p.id === packageId);
  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(400).json({ ok: false, error: 'ဘဏ်ရွေးချယ်မှု မမှန်ကန်ပါ။' });

  const validation = validateOrderSubmission({ gameId, serverId, pkg, bankKey, txnId, senderName, slipBase64 }, db.orders);
  if (!validation.ok) {
    addLog('WARN', `Blocked invalid/duplicate slip (${game.shortName} ID: ${gameId})`);
    saveDB(db);
    return res.status(400).json({ ok: false, error: validation.errors.join(' ') });
  }

  const finalPrice = calcFinalPrice(pkg);
  const slipUrl = saveBase64Image(slipBase64, 'slip');
  const order = {
    id: `TCG-${Date.now().toString().slice(-6)}`,
    userId: authUser?.userId || userId || 'GUEST',
    gameKey: game.key,
    gameName: game.shortName,
    gameFullName: game.name,
    gameId: String(gameId).trim(),
    serverId: String(serverId || '').trim(),
    packageId: pkg.id,
    supplierSku: pkg.supplierSku || pkg.id,
    packageTitle: pkg.title,
    packageAmount: pkg.amount,
    originalPriceMmk: pkg.priceMmk,
    discountPct: Number(pkg.discountPct || 0),
    priceMmk: finalPrice,
    bankKey: bank.key,
    bankName: bank.name,
    txnId: validation.cleanTxn,
    senderName: String(senderName).trim(),
    slipUrl,
    slipHash: validation.slipHash,
    status: 'PENDING_VERIFICATION',
    statusNote: 'ငွေလွှဲပြေစာ အစစ်အမှန် စစ်ဆေးနေပါသည်။ အတည်ပြုပြီးမှ ဂိမ်းထဲ Auto ပို့ဆောင်ပေးပါမည်။',
    supplierRef: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.orders.unshift(order);
  addLog('INFO', `New Order ${order.id}: ${order.gameName} ${order.packageTitle} (${order.priceMmk.toLocaleString()} MMK) via ${order.bankName}`);
  saveDB(db);

  io.emit('admin:new-order', order);
  notifyAdminsPush({
    title: `New Top-Up Order ${order.id}`,
    body: `${order.gameName} • ${order.packageTitle} (${order.priceMmk.toLocaleString()} MMK) via ${order.bankName}`,
    url: '/admin.html',
    tag: `order-${order.id}`,
  });

  res.json({ ok: true, order });
});

app.get('/api/orders/track', (req, res) => {
  const { orderId, userId } = req.query;
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || userId;
  let list = [];
  if (orderId) {
    list = db.orders.filter((o) => o.id.toUpperCase() === String(orderId).trim().toUpperCase());
  } else if (uid) {
    list = db.orders.filter((o) => o.userId === uid);
  }
  res.json({ ok: true, orders: list.slice(0, 30) });
});

// ---------------------------------------------------------
// TOURNAMENTS (Conditional Display — Only active Admin-published tournaments!)
// ---------------------------------------------------------
app.get('/api/tournaments', (req, res) => {
  const active = db.tournaments.filter((t) => t.active);
  const m = loadManifest();
  const v = m.version || 1;
  const banks = db.banks.map((b) => ({ ...b, logo: withAssetVersion(b.logo, v) }));
  res.json({ ok: true, tournaments: active, banks });
});

app.post('/api/tournaments/:id/register', async (req, res) => {
  const t = db.tournaments.find((x) => x.id === req.params.id && x.active);
  if (!t) {
    return res.status(404).json({ ok: false, error: 'လက်ရှိဖွင့်ထားသော ပြိုင်ပွဲ မတွေ့ပါ။' });
  }

  const authUser = getAuthUser(req);
  const {
    userId,
    squadName,
    squadLogoBase64,
    leaderName,
    leaderTelegram,
    leaderPhone,
    players,
    bankKey,
    txnId,
    slipBase64,
    agreedRules,
  } = req.body || {};

  if (!agreedRules) {
    return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲစည်းကမ်းချက်များနှင့် ၁၀ မိနစ် နောက်ကျပါက Auto Lose စည်းကမ်းကို သဘောတူရပါမည်။' });
  }
  if (!squadName || String(squadName).trim().length < 2) {
    return res.status(400).json({ ok: false, error: 'Squad / Team နာမည် ထည့်ပါ။' });
  }
  if (!squadLogoBase64 || !squadLogoBase64.startsWith('data:image/')) {
    return res.status(400).json({ ok: false, error: 'Squad / Team Logo ပုံ မဖြစ်မနေ တင်ရပါမည်။' });
  }
  if (!leaderTelegram || String(leaderTelegram).trim().length < 2) {
    return res.status(400).json({ ok: false, error: 'Leader Telegram Username (@username) ထည့်ပါ။' });
  }
  if (!leaderPhone || String(leaderPhone).trim().length < 7) {
    return res.status(400).json({ ok: false, error: 'Leader ဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်ပါ။' });
  }

  const playerList = Array.isArray(players) ? players : [];
  if (!playerList.length) {
    return res.status(400).json({ ok: false, error: 'ကစားသမားအချက်အလက်နှင့် ဓာတ်ပုံ အနည်းဆုံး ၁ ဦး ထည့်ပါ။' });
  }

  const savedPlayers = [];
  for (let i = 0; i < playerList.length; i++) {
    const p = playerList[i];
    if (!p.ign || !p.photoBase64) {
      return res.status(400).json({ ok: false, error: `ကစားသမား #${i + 1} ၏ IGN နှင့် ဓာတ်ပုံ ပြည့်စုံစွာ ထည့်ပါ။` });
    }
    const photoUrl = saveBase64Image(p.photoBase64, `player-${i + 1}`);
    savedPlayers.push({
      ign: String(p.ign).trim(),
      gameId: String(p.gameId || '').trim(),
      role: String(p.role || '').trim(),
      photoUrl,
    });
  }

  let slipUrl = null;
  let bankName = 'FREE ENTRY';
  const entryFee = Number(t.entryFeeMmk || 0);
  if (entryFee > 0) {
    const bank = db.banks.find((b) => b.key === bankKey);
    if (!bank) return res.status(400).json({ ok: false, error: 'ဝင်ကြေးလွှဲသည့် ဘဏ်ရွေးချယ်ပါ။' });
    if (!txnId || String(txnId).trim().length < 5) {
      return res.status(400).json({ ok: false, error: 'ဝင်ကြေးငွေလွှဲ Transaction ID ထည့်ပါ။' });
    }
    if (!slipBase64 || !slipBase64.startsWith('data:image/')) {
      return res.status(400).json({ ok: false, error: 'ဝင်ကြေးငွေလွှဲပြေစာ (Slip) ဓာတ်ပုံ တင်ပါ။' });
    }
    bankName = bank.name;
    slipUrl = saveBase64Image(slipBase64, 'trn-slip');
  }

  const squadLogoUrl = saveBase64Image(squadLogoBase64, 'squad-logo');
  const cleanTg = String(leaderTelegram).trim().startsWith('@')
    ? String(leaderTelegram).trim()
    : `@${String(leaderTelegram).trim()}`;

  const reg = {
    id: `REG-${Date.now().toString().slice(-6)}`,
    tournamentId: t.id,
    tournamentTitle: t.title,
    game: t.game,
    format: t.format,
    userId: authUser?.userId || userId || 'GUEST',
    squadName: String(squadName).trim(),
    squadLogoUrl,
    leaderName: String(leaderName || squadName).trim(),
    leaderTelegram: cleanTg,
    leaderPhone: String(leaderPhone).trim(),
    players: savedPlayers,
    entryFeeMmk: entryFee,
    bankName,
    txnId: String(txnId || '').trim().toUpperCase(),
    slipUrl,
    agreedRules: true,
    status: 'PENDING_REVIEW',
    adminNote: 'Admin မှ အချက်အလက်နှင့် ငွေလွှဲပြေစာ စစ်ဆေးနေပါသည်။',
    createdAt: new Date().toISOString(),
  };

  db.registrations.unshift(reg);
  addLog('INFO', `New Tournament Registration ${reg.id}: Squad "${reg.squadName}" (${reg.leaderTelegram}) for "${t.title}"`);
  saveDB(db);

  io.emit('admin:new-registration', reg);
  notifyAdminsPush({
    title: `New Squad Registration: ${reg.squadName}`,
    body: `${t.title} • Leader: ${reg.leaderTelegram} (${reg.leaderPhone}) • ${entryFee > 0 ? `${entryFee.toLocaleString()} MMK Slip Attached` : 'Free Entry'}`,
    url: '/admin.html',
    tag: `reg-${reg.id}`,
  });

  res.json({ ok: true, registration: reg });
});

app.get('/api/tournaments/my-registrations', (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId;
  const list = uid ? db.registrations.filter((r) => r.userId === uid) : [];
  res.json({ ok: true, registrations: list.slice(0, 20) });
});

// ---------------------------------------------------------
// LIVE & HIGHLIGHTS APIs
// ---------------------------------------------------------
app.get('/api/live/state', (req, res) => {
  const authUser = getAuthUser(req);
  const userId = authUser?.userId || req.query.userId || '';
  const safeMatch = { ...db.liveMatch };
  delete safeMatch.multistream; // Never leak RTMP keys to public clients
  res.json({
    ok: true,
    liveMatch: safeMatch,
    comments: db.comments.slice(-80),
    viewerCount: liveViewerSockets.size,
    ban: getActiveBan(userId),
  });
});

app.post('/api/live/report', (req, res) => {
  const { commentId, reportedUserId, reportedUserName, commentText, reason, reporterId } = req.body || {};
  const report = {
    id: `RPT-${Date.now().toString().slice(-6)}`,
    commentId: commentId || null,
    reportedUserId: reportedUserId || 'UNKNOWN',
    reportedUserName: reportedUserName || 'Viewer',
    commentText: commentText || '',
    reason: reason || 'Abusive text / spam',
    reporterId: reporterId || 'GUEST',
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  addLog('WARN', `Chat Report ${report.id} against ${report.reportedUserName}`);
  saveDB(db);
  io.emit('admin:new-report', report);
  res.json({ ok: true, report });
});

app.get('/api/highlights', (req, res) => {
  res.json({ ok: true, items: db.highlights });
});

// ---------------------------------------------------------
// MESSENGER-STYLE HELP & SUPPORT + GROQ AI + ADMIN ESCALATION
// ---------------------------------------------------------
function getOrCreateSupportThread(userId, userName, userAvatar, userEmail, lang) {
  let thread = db.supportThreads.find((t) => t.userId === userId);
  if (!thread) {
    thread = {
      id: `SUP-${Date.now().toString().slice(-6)}`,
      userId,
      userName: userName || userId,
      userAvatar: userAvatar || '/assets/images/tcg-emblem-blue.png',
      userEmail: userEmail || '',
      lang: lang || 'my',
      aiEnabled: true,
      escalated: false,
      status: 'OPEN',
      unreadByAdmin: 0,
      messages: [
        {
          id: `m-welcome-${Date.now()}`,
          sender: 'ai',
          senderName: 'TCG Groq AI Support',
          text: 'မင်္ဂလာပါ! TCG Game Shop 24/7 Support မှ ကြိုဆိုပါတယ်။ Diamond/UC ဝယ်ယူမှု၊ ဈေးနှုန်း၊ ပြိုင်ပွဲစည်းကမ်းနဲ့ Live ကိစ္စတွေကို မေးမြန်းနိုင်ပါတယ်။ အရေးကြီးတဲ့ ငွေလွှဲပြဿနာရှိရင် Admin နဲ့ ချက်ချင်းချိတ်ဆက်ပေးပါမယ်။',
          createdAt: new Date().toISOString(),
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    db.supportThreads.unshift(thread);
  }
  return thread;
}

app.get('/api/support/thread', (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId;
  if (!uid) return res.status(400).json({ ok: false, error: 'User ID missing' });
  const thread = getOrCreateSupportThread(uid, authUser?.name || req.query.userName, authUser?.avatar, authUser?.email, req.query.lang);
  saveDB(db);
  res.json({ ok: true, thread });
});

app.post('/api/support/message', async (req, res) => {
  const authUser = getAuthUser(req);
  const { userId, userName, userAvatar, text, imageBase64, lang } = req.body || {};
  const uid = authUser?.userId || userId;
  const cleanText = String(text || '').trim();
  if (!uid || (!cleanText && !imageBase64)) {
    return res.status(400).json({ ok: false, error: 'စာသား သို့မဟုတ် ဓာတ်ပုံ ထည့်ပို့ပါ။' });
  }

  const thread = getOrCreateSupportThread(uid, authUser?.name || userName, authUser?.avatar || userAvatar, authUser?.email, lang);
  if (lang) thread.lang = lang;

  const imgUrl = imageBase64 ? saveBase64Image(imageBase64, 'support') : null;
  const userMsg = {
    id: `m-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    sender: 'user',
    senderName: thread.userName,
    text: cleanText,
    imageUrl: imgUrl,
    createdAt: new Date().toISOString(),
  };
  thread.messages.push(userMsg);
  thread.status = 'OPEN';
  thread.unreadByAdmin = (thread.unreadByAdmin || 0) + 1;
  thread.updatedAt = new Date().toISOString();

  // Move thread to top
  db.supportThreads = [thread, ...db.supportThreads.filter((t) => t.id !== thread.id)];
  saveDB(db);

  io.emit(`support:thread:${thread.id}`, { thread });
  io.emit('admin:support-update', thread);

  let aiMsg = null;
  if (thread.aiEnabled) {
    const userOrders = db.orders.filter((o) => o.userId === uid);
    const aiResult = await generateSupportReply({
      message: cleanText || '[User sent an image attachment]',
      history: thread.messages.slice(-10),
      lang: thread.lang || 'my',
      db,
      userOrders,
      runtimeSettings: db.runtimeSettings,
    });

    aiMsg = {
      id: `m-ai-${Date.now()}`,
      sender: 'ai',
      senderName: aiResult.engine || 'TCG Groq AI',
      text: aiResult.reply,
      escalated: aiResult.escalated,
      createdAt: new Date().toISOString(),
    };
    thread.messages.push(aiMsg);
    thread.updatedAt = new Date().toISOString();

    if (aiResult.escalated) {
      thread.escalated = true;
      addLog('WARN', `AI Escalated Support Ticket ${thread.id} (${thread.userName}): "${cleanText.slice(0, 60)}"`);
      io.emit('admin:support-escalated', { threadId: thread.id, userName: thread.userName, preview: cleanText });
      notifyAdminsPush({
        title: `URGENT AI Escalation — ${thread.userName}`,
        body: cleanText.slice(0, 120) || 'User needs direct Admin support',
        url: '/admin.html',
        tag: `esc-${thread.id}`,
      });
    }
    saveDB(db);
    io.emit(`support:thread:${thread.id}`, { thread });
    io.emit('admin:support-update', thread);
  } else {
    // Direct Admin mode (AI paused on this thread) -> notify Admin immediately
    notifyAdminsPush({
      title: `Support Message from ${thread.userName}`,
      body: cleanText.slice(0, 120) || 'Image attachment',
      url: '/admin.html',
      tag: `sup-${thread.id}`,
    });
  }

  res.json({ ok: true, thread, userMsg, aiMsg });
});

// ---------------------------------------------------------
// BANK AUTO-VERIFY WEBHOOK
// ---------------------------------------------------------
app.post('/api/webhook/bank-verified', async (req, res) => {
  const secret = req.headers['x-webhook-secret'];
  if (!process.env.BANK_WEBHOOK_SECRET || secret !== process.env.BANK_WEBHOOK_SECRET) {
    return res.status(401).json({ ok: false, error: 'Invalid webhook secret' });
  }
  const { txnId, amountMmk } = req.body || {};
  const order = db.orders.find(
    (o) =>
      o.status === 'PENDING_VERIFICATION' &&
      o.txnId === String(txnId || '').trim().toUpperCase() &&
      Number(o.priceMmk) === Number(amountMmk)
  );
  if (!order) return res.status(404).json({ ok: false, error: 'No matching pending order' });

  try {
    const dlv = await deliverTopUpOrder(order, db.runtimeSettings);
    order.status = 'DELIVERED';
    order.supplierRef = dlv.supplierRef;
    order.statusNote = `ဘဏ်ငွေဝင်ကြောင်း Auto အတည်ပြုပြီး ဂိမ်းထဲ ပို့ဆောင်ပြီးပါပြီ (Ref: ${dlv.supplierRef})`;
    order.updatedAt = new Date().toISOString();
    addLog('SUCCESS', `Webhook Auto-Delivered Order ${order.id} (Ref: ${dlv.supplierRef})`);
    saveDB(db);
    io.emit('order:updated', order);
    notifyUsersPush({
      eventType: 'order_delivered',
      prefKey: 'orders',
      targetUserId: order.userId,
      ctx: { orderId: order.id, gameName: order.gameName, packageTitle: order.packageTitle, gameId: order.gameId },
      url: '/',
    });
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ---------------------------------------------------------
// PRIVATE ADMIN CONSOLE APIs (Completely Separated)
// ---------------------------------------------------------
app.post('/api/admin/login', (req, res) => {
  const { pin, remoteToken } = req.body || {};
  if (String(pin) === String(ADMIN_PIN)) {
    addLog('INFO', 'Root Admin #001 authenticated into TCG Admin Center');
    saveDB(db);
    return res.json({ ok: true, mode: 'full' });
  }
  if (remoteToken && String(remoteToken).toUpperCase() === String(db.runtimeSettings.remotePairToken).toUpperCase()) {
    addLog('INFO', '2-Phone Remote Live Controller paired');
    saveDB(db);
    return res.json({ ok: true, mode: 'remote' });
  }
  addLog('WARN', 'Failed Admin login attempt');
  saveDB(db);
  res.status(401).json({ ok: false, error: 'Admin Security PIN မှားယွင်းနေပါသည်။' });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const delivered = db.orders.filter((o) => o.status === 'DELIVERED');
  const pending = db.orders.filter((o) => o.status === 'PENDING_VERIFICATION');
  const approvedRegs = db.registrations.filter((r) => r.status === 'APPROVED');

  const finance = {
    totalRevenueMmk: delivered.reduce((s, o) => s + Number(o.priceMmk || 0), 0),
    todayRevenueMmk: delivered.filter((o) => (o.updatedAt || '').startsWith(todayStr)).reduce((s, o) => s + Number(o.priceMmk || 0), 0),
    pendingMmk: pending.reduce((s, o) => s + Number(o.priceMmk || 0), 0),
    deliveredCount: delivered.length,
    pendingCount: pending.length,
    tournamentRevenueMmk: approvedRegs.reduce((s, r) => s + Number(r.entryFeeMmk || 0), 0),
    pushSubscribersUsers: db.pushSubscriptions.filter((s) => s.role === 'user').length,
    pushSubscribersAdmins: db.pushSubscriptions.filter((s) => s.role === 'admin').length,
  };

  res.json({
    ok: true,
    finance,
    games: db.games,
    orders: db.orders,
    banks: db.banks,
    liveMatch: db.liveMatch,
    relayStatus: multistreamRelay.getRelayStatus(),
    tournaments: db.tournaments,
    registrations: db.registrations,
    supportThreads: db.supportThreads,
    comments: db.comments.slice(-100),
    reports: db.reports,
    bans: db.bans,
    highlights: db.highlights,
    users: db.users.map(sanitizeUser),
    runtimeSettings: {
      ...db.runtimeSettings,
      groqApiKeySet: Boolean(db.runtimeSettings.groqApiKey || process.env.GROQ_API_KEY),
    },
    systemLogs: db.systemLogs.slice(0, 120),
    viewerCount: liveViewerSockets.size,
    uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
  });
});

// Admin Order Approve & Auto-Send via Supplier API
app.post('/api/admin/orders/:id/approve', requireAdmin, async (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ ok: false, error: 'Order မတွေ့ပါ။' });
  if (order.status === 'DELIVERED') return res.json({ ok: true, order });

  try {
    const dlv = await deliverTopUpOrder(order, db.runtimeSettings);
    order.status = 'DELIVERED';
    order.supplierRef = dlv.supplierRef;
    order.statusNote = `ငွေလွှဲအစစ်အမှန် အတည်ပြုပြီး ဂိမ်းအကောင့်ထဲ ပို့ဆောင်ပြီးပါပြီ (Ref: ${dlv.supplierRef})`;
    order.updatedAt = new Date().toISOString();
    addLog('SUCCESS', `Approved & Delivered ${order.id} (${order.gameName} ${order.packageTitle} -> ${order.gameId})`);
    saveDB(db);
    io.emit('order:updated', order);
    notifyUsersPush({
      eventType: 'order_delivered',
      prefKey: 'orders',
      targetUserId: order.userId,
      ctx: { orderId: order.id, gameName: order.gameName, packageTitle: order.packageTitle, gameId: order.gameId },
      url: '/',
    });
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/admin/orders/:id/reject', requireAdmin, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ ok: false, error: 'Order မတွေ့ပါ။' });
  order.status = 'REJECTED';
  order.statusNote = req.body.reason || 'ငွေလွှဲအစစ်အမှန် မဝင်ရောက်ပါ (ပြေစာအတု/မမှန်ကန်ပါ) — ဂိမ်းထဲမပို့ဆောင်ပါ။';
  order.updatedAt = new Date().toISOString();
  addLog('WARN', `Rejected Order ${order.id}: ${order.statusNote}`);
  saveDB(db);
  io.emit('order:updated', order);
  notifyUsersPush({
    eventType: 'order_rejected',
    prefKey: 'orders',
    targetUserId: order.userId,
    ctx: { orderId: order.id, reason: order.statusNote },
    url: '/',
  });
  res.json({ ok: true, order });
});

// Admin Pricing, Discount % & Package Manager
app.post('/api/admin/pricing/package', requireAdmin, (req, res) => {
  const { gameKey, id, title, amount, bonus, priceMmk, discountPct, badge, badgeTone, supplierSku, icon } = req.body || {};
  const game = db.games.find((g) => g.key === gameKey);
  if (!game) return res.status(400).json({ ok: false, error: 'Game မတွေ့ပါ။' });

  let pkg = id ? game.packages.find((p) => p.id === id) : null;
  const cleanDisc = Math.min(80, Math.max(0, Number(discountPct) || 0));
  const autoBadge = cleanDisc > 0 && (!badge || badge.includes('% OFF')) ? `-${cleanDisc}% OFF` : String(badge || '');

  if (pkg) {
    if (title !== undefined) pkg.title = String(title).trim();
    if (amount !== undefined) pkg.amount = String(amount).trim();
    if (bonus !== undefined) pkg.bonus = String(bonus).trim();
    if (priceMmk !== undefined) pkg.priceMmk = Math.max(0, Number(priceMmk) || 0);
    pkg.discountPct = cleanDisc;
    pkg.badge = autoBadge;
    if (badgeTone !== undefined) pkg.badgeTone = cleanDisc > 0 ? 'red' : String(badgeTone);
    if (supplierSku !== undefined) pkg.supplierSku = String(supplierSku).trim();
  } else {
    pkg = {
      id: `${gameKey}-${Date.now().toString().slice(-5)}`,
      supplierSku: String(supplierSku || `${gameKey}_custom`).trim(),
      title: String(title || 'New Pack').trim(),
      amount: String(amount || '').trim(),
      bonus: String(bonus || 'Instant Auto').trim(),
      priceMmk: Math.max(0, Number(priceMmk) || 0),
      discountPct: cleanDisc,
      badge: autoBadge,
      badgeTone: cleanDisc > 0 ? 'red' : badgeTone || 'blue',
      icon: icon || game.heroIcon,
    };
    game.packages.push(pkg);
  }

  addLog('INFO', `Updated Pricing: ${game.shortName} ${pkg.title} = ${pkg.priceMmk} MMK (-${pkg.discountPct}%)`);
  saveDB(db);
  res.json({ ok: true, package: pkg });
});

app.post('/api/admin/pricing/game-discount', requireAdmin, (req, res) => {
  const { gameKey, discountPct } = req.body || {};
  const game = db.games.find((g) => g.key === gameKey);
  if (!game) return res.status(400).json({ ok: false, error: 'Game မတွေ့ပါ။' });
  const disc = Math.min(80, Math.max(0, Number(discountPct) || 0));
  game.packages.forEach((p) => {
    p.discountPct = disc;
    if (disc > 0) {
      p.badge = `-${disc}% OFF`;
      p.badgeTone = 'red';
    } else if (p.badge && p.badge.includes('% OFF')) {
      p.badge = '';
    }
  });
  addLog('INFO', `Applied ${disc}% global discount to all ${game.shortName} packages`);
  saveDB(db);
  res.json({ ok: true, packages: game.packages });
});

app.delete('/api/admin/pricing/package/:gameKey/:pkgId', requireAdmin, (req, res) => {
  const game = db.games.find((g) => g.key === req.params.gameKey);
  if (!game) return res.status(404).json({ ok: false, error: 'Game မတွေ့ပါ။' });
  game.packages = game.packages.filter((p) => p.id !== req.params.pkgId);
  saveDB(db);
  res.json({ ok: true });
});

// Admin Finance, API & Groq AI Runtime Settings
app.post('/api/admin/settings', requireAdmin, (req, res) => {
  const s = req.body || {};
  const rs = db.runtimeSettings;
  if (s.groqApiKey !== undefined && s.groqApiKey !== '') rs.groqApiKey = String(s.groqApiKey).trim();
  if (s.groqModel !== undefined) rs.groqModel = String(s.groqModel).trim();
  if (s.googleClientId !== undefined) rs.googleClientId = String(s.googleClientId).trim();
  if (s.supplierMode !== undefined) rs.supplierMode = String(s.supplierMode).trim();
  if (s.supplierProvider !== undefined) rs.supplierProvider = String(s.supplierProvider).trim();
  if (s.supplierApiUrl !== undefined) rs.supplierApiUrl = String(s.supplierApiUrl).trim();
  if (s.supplierApiKey !== undefined && s.supplierApiKey !== '') rs.supplierApiKey = String(s.supplierApiKey).trim();
  if (s.supplierApiSecret !== undefined && s.supplierApiSecret !== '') rs.supplierApiSecret = String(s.supplierApiSecret).trim();
  if (s.supplierUserId !== undefined) rs.supplierUserId = String(s.supplierUserId).trim();
  if (s.regeneratePairToken) rs.remotePairToken = crypto.randomBytes(6).toString('hex').toUpperCase();
  addLog('INFO', `Admin updated API & System Settings (Supplier Mode: ${rs.supplierMode})`);
  saveDB(db);
  res.json({ ok: true, runtimeSettings: rs });
});

app.post('/api/admin/banks', requireAdmin, (req, res) => {
  const { banks } = req.body || {};
  if (!Array.isArray(banks)) return res.status(400).json({ ok: false, error: 'Invalid bank data' });
  db.banks = banks;
  addLog('INFO', 'Updated Payment Bank Accounts');
  saveDB(db);
  res.json({ ok: true, banks: db.banks });
});

// Admin Live Broadcast + 2-Phone Controller + External Live Pull + Multistream Out
app.post('/api/admin/live', requireAdmin, (req, res) => {
  const body = req.body || {};
  const lm = db.liveMatch;
  const wasLive = lm.isLive;

  if (typeof body.isLive === 'boolean') lm.isLive = body.isLive;
  if (body.game !== undefined) lm.game = String(body.game);
  if (body.matchTitle !== undefined) lm.matchTitle = String(body.matchTitle);
  if (body.formatLabel !== undefined) lm.formatLabel = String(body.formatLabel);
  if (body.modeLabel !== undefined) lm.modeLabel = String(body.modeLabel);
  if (body.streamUrl !== undefined) lm.streamUrl = String(body.streamUrl).trim();
  if (body.streamType !== undefined) lm.streamType = String(body.streamType).trim();

  if (body.teamAName !== undefined) lm.teamA.name = String(body.teamAName);
  if (body.teamBName !== undefined) lm.teamB.name = String(body.teamBName);
  if (body.teamAScore !== undefined) lm.teamA.score = Math.max(0, Number(body.teamAScore) || 0);
  if (body.teamBScore !== undefined) lm.teamB.score = Math.max(0, Number(body.teamBScore) || 0);
  if (body.teamALogoUrl) lm.teamA.logo = body.teamALogoUrl;
  if (body.teamBLogoUrl) lm.teamB.logo = body.teamBLogoUrl;

  if (body.teamALogoBase64) {
    const savedA = saveBase64Image(body.teamALogoBase64, 'teamA');
    if (savedA) lm.teamA.logo = savedA;
  }
  if (body.teamBLogoBase64) {
    const savedB = saveBase64Image(body.teamBLogoBase64, 'teamB');
    if (savedB) lm.teamB.logo = savedB;
  }
  if (body.adBanner) {
    lm.adBanner = {
      title: String(body.adBanner.title || lm.adBanner.title),
      subtitle: String(body.adBanner.subtitle || lm.adBanner.subtitle),
      ctaText: String(body.adBanner.ctaText || lm.adBanner.ctaText),
      ctaUrl: String(body.adBanner.ctaUrl || lm.adBanner.ctaUrl),
    };
  }
  if (body.multistream) {
    lm.multistream = { ...lm.multistream, ...body.multistream };
  }

  lm.updatedAt = new Date().toISOString();
  addLog('INFO', `Live Broadcast updated: ${lm.teamA.name} (${lm.teamA.score}) : (${lm.teamB.score}) ${lm.teamB.name} [${lm.isLive ? 'LIVE' : 'OFFLINE'}]`);
  saveDB(db);

  const safeMatch = { ...lm };
  delete safeMatch.multistream;
  io.emit('live:match-updated', safeMatch);

  // Trigger background Push Notifications to all subscribed users when transitioning to LIVE!
  if (!wasLive && lm.isLive) {
    notifyUsersPush({
      eventType: 'live_started',
      prefKey: 'live',
      ctx: { game: lm.game, matchTitle: lm.matchTitle, teamA: lm.teamA.name, teamB: lm.teamB.name },
      url: '/live.html',
    });
  }

  res.json({ ok: true, liveMatch: lm });
});

app.post('/api/admin/multistream/start', requireAdmin, (req, res) => {
  const { sourceUrl, multistream } = req.body || {};
  if (multistream) {
    db.liveMatch.multistream = { ...db.liveMatch.multistream, ...multistream };
    saveDB(db);
  }
  const result = multistreamRelay.startMultiPlatformRelay(sourceUrl || db.liveMatch.streamUrl, db.liveMatch.multistream);
  addLog('INFO', `Multistream Relay triggered: ${JSON.stringify(result.results)}`);
  saveDB(db);
  res.json(result);
});

app.post('/api/admin/multistream/stop', requireAdmin, (req, res) => {
  multistreamRelay.stopAllRelays();
  addLog('INFO', 'Stopped all Multistream RTMP relays');
  saveDB(db);
  res.json({ ok: true, active: multistreamRelay.getRelayStatus() });
});

// Admin Tournament Publisher & Registration Review
app.post('/api/admin/tournaments', requireAdmin, (req, res) => {
  const { id, title, game, format, prizePool, entryFeeMmk, maxSquads, scheduleText, description, posterBase64, active } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲနာမည် ထည့်ပါ။' });

  const posterUrl = posterBase64 ? saveBase64Image(posterBase64, 'trn-poster') : null;
  let trn = id ? db.tournaments.find((t) => t.id === id) : null;
  const isNewActive = !trn && active !== false;

  if (trn) {
    trn.title = String(title).trim();
    trn.game = String(game || trn.game);
    trn.format = String(format || trn.format);
    trn.prizePool = String(prizePool || trn.prizePool);
    trn.entryFeeMmk = Math.max(0, Number(entryFeeMmk) || 0);
    trn.maxSquads = Math.max(2, Number(maxSquads) || 16);
    trn.scheduleText = String(scheduleText || trn.scheduleText);
    trn.description = String(description || '');
    if (posterUrl) trn.posterUrl = posterUrl;
    if (typeof active === 'boolean') trn.active = active;
    trn.updatedAt = new Date().toISOString();
  } else {
    trn = {
      id: `TRN-${Date.now().toString().slice(-5)}`,
      title: String(title).trim(),
      game: String(game || 'Mobile Legends: Bang Bang'),
      format: String(format || '5v5 • Squad Tournament'),
      prizePool: String(prizePool || '500,000 MMK + Diamonds'),
      entryFeeMmk: Math.max(0, Number(entryFeeMmk) || 0),
      maxSquads: Math.max(2, Number(maxSquads) || 16),
      scheduleText: String(scheduleText || 'Sunday 8:00 PM MMT'),
      description: String(description || ''),
      posterUrl: posterUrl || '/assets/images/live-stage-bg.jpg',
      active: active !== false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.tournaments.unshift(trn);
  }

  addLog('INFO', `Tournament "${trn.title}" saved (${trn.active ? 'OPEN' : 'CLOSED'})`);
  saveDB(db);
  io.emit('tournaments:updated');

  if (isNewActive && trn.active) {
    notifyUsersPush({
      eventType: 'tournament_announced',
      prefKey: 'tournaments',
      ctx: { title: trn.title, game: trn.game, prize: trn.prizePool },
      url: '/tournaments.html',
    });
  }

  res.json({ ok: true, tournament: trn });
});

app.post('/api/admin/tournaments/:id/toggle', requireAdmin, (req, res) => {
  const trn = db.tournaments.find((t) => t.id === req.params.id);
  if (!trn) return res.status(404).json({ ok: false, error: 'Tournament မတွေ့ပါ။' });
  trn.active = !trn.active;
  trn.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit('tournaments:updated');
  if (trn.active) {
    notifyUsersPush({
      eventType: 'tournament_announced',
      prefKey: 'tournaments',
      ctx: { title: trn.title, game: trn.game, prize: trn.prizePool },
      url: '/tournaments.html',
    });
  }
  res.json({ ok: true, tournament: trn });
});

app.delete('/api/admin/tournaments/:id', requireAdmin, (req, res) => {
  db.tournaments = db.tournaments.filter((t) => t.id !== req.params.id);
  saveDB(db);
  io.emit('tournaments:updated');
  res.json({ ok: true });
});

app.post('/api/admin/registrations/:id/status', requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ ok: false, error: 'Registration မတွေ့ပါ။' });
  const { status, adminNote } = req.body || {};
  reg.status = status === 'APPROVED' ? 'APPROVED' : 'REJECTED';
  reg.adminNote = adminNote || (reg.status === 'APPROVED' ? 'ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီးပါပြီ။ သတ်မှတ်ချိန်ထက် ၁၀ မိနစ်ထက် နောက်မကျစေရန် အဆင်သင့်ပြင်ထားပါ။' : 'စာရင်းသွင်းမှု ပယ်ချခံရပါသည်။');
  saveDB(db);
  io.emit('tournaments:updated');
  res.json({ ok: true, registration: reg });
});

// 1-Click Assign Registered Squad straight into Live Arena Team A or Team B!
app.post('/api/admin/registrations/:id/send-to-live', requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ ok: false, error: 'Registration မတွေ့ပါ။' });
  const side = req.body.side === 'B' ? 'teamB' : 'teamA';
  db.liveMatch[side].name = reg.squadName;
  if (reg.squadLogoUrl) db.liveMatch[side].logo = reg.squadLogoUrl;
  db.liveMatch.game = reg.game;
  db.liveMatch.matchTitle = reg.tournamentTitle;
  db.liveMatch.updatedAt = new Date().toISOString();
  saveDB(db);
  const safeMatch = { ...db.liveMatch };
  delete safeMatch.multistream;
  io.emit('live:match-updated', safeMatch);
  res.json({ ok: true, liveMatch: db.liveMatch });
});

// Admin Support Messenger Inbox Reply
app.post('/api/admin/support/:threadId/reply', requireAdmin, (req, res) => {
  const thread = db.supportThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ ok: false, error: 'Support thread မတွေ့ပါ။' });
  const { text, pauseAi } = req.body || {};
  const cleanText = String(text || '').trim();
  if (!cleanText) return res.status(400).json({ ok: false, error: 'ပြန်ကြားစာ ရေးထည့်ပါ။' });

  const msg = {
    id: `m-adm-${Date.now()}`,
    sender: 'admin',
    senderName: 'TCG Official Admin',
    text: cleanText,
    createdAt: new Date().toISOString(),
  };
  thread.messages.push(msg);
  thread.unreadByAdmin = 0;
  thread.escalated = false;
  if (typeof pauseAi === 'boolean') thread.aiEnabled = !pauseAi;
  thread.updatedAt = new Date().toISOString();
  saveDB(db);

  io.emit(`support:thread:${thread.id}`, { thread });
  io.emit('admin:support-update', thread);
  notifyUsersPush({
    eventType: 'support_reply',
    prefKey: 'enabled',
    targetUserId: thread.userId,
    ctx: { preview: cleanText.slice(0, 110) },
    url: '/support.html',
  });
  res.json({ ok: true, thread });
});

app.post('/api/admin/support/:threadId/config', requireAdmin, (req, res) => {
  const thread = db.supportThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ ok: false, error: 'Thread မတွေ့ပါ။' });
  if (typeof req.body.aiEnabled === 'boolean') thread.aiEnabled = req.body.aiEnabled;
  if (req.body.status) thread.status = req.body.status;
  if (req.body.clearEscalation) thread.escalated = false;
  thread.unreadByAdmin = 0;
  saveDB(db);
  io.emit('admin:support-update', thread);
  res.json({ ok: true, thread });
});

// Admin Moderation & Bans
app.post('/api/admin/ban', requireAdmin, (req, res) => {
  const { userId, userName, hours, permanent, reason } = req.body || {};
  if (!userId) return res.status(400).json({ ok: false, error: 'User ID လိုအပ်ပါသည်။' });
  db.bans = db.bans.filter((b) => b.userId !== userId);
  const isPerm = Boolean(permanent);
  const durationHours = isPerm ? null : Number(hours) || 22;
  const expiresAt = isPerm ? null : new Date(Date.now() + durationHours * 3600 * 1000).toISOString();
  const banRecord = {
    userId,
    userName: userName || userId,
    permanent: isPerm,
    hours: durationHours,
    expiresAt,
    reason: reason || 'Abusive text / spam',
    createdAt: new Date().toISOString(),
  };
  db.bans.unshift(banRecord);
  db.comments = db.comments.filter((c) => c.userId !== userId);
  db.reports.forEach((r) => { if (r.reportedUserId === userId) r.status = 'ACTION_TAKEN'; });
  addLog('WARN', `Moderation: ${banRecord.userName} (${isPerm ? 'Permanent Ban' : `${durationHours}h Timeout`})`);
  saveDB(db);
  io.emit('live:user-banned', banRecord);
  io.emit('live:comments-sync', db.comments.slice(-80));
  res.json({ ok: true, ban: banRecord });
});

app.post('/api/admin/unban', requireAdmin, (req, res) => {
  const { userId } = req.body || {};
  db.bans = db.bans.filter((b) => b.userId !== userId);
  saveDB(db);
  io.emit('live:user-unbanned', { userId });
  res.json({ ok: true });
});

// Admin Highlights & News
app.post('/api/admin/highlights', requireAdmin, (req, res) => {
  const { type, game, title, summary, videoUrl, thumbnailBase64 } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ခေါင်းစဉ်ထည့်ပါ။' });
  const thumb = thumbnailBase64 ? saveBase64Image(thumbnailBase64, 'hl') : '/assets/images/live-stage-bg.jpg';
  const item = {
    id: `post-${Date.now()}`,
    type: type === 'news' ? 'news' : 'highlight',
    game: game || 'MLBB',
    title: String(title).trim(),
    summary: String(summary || '').trim(),
    videoUrl: String(videoUrl || '').trim(),
    thumbnail: thumb,
    createdAt: new Date().toISOString(),
  };
  db.highlights.unshift(item);
  addLog('INFO', `Published ${item.type.toUpperCase()}: ${item.title}`);
  saveDB(db);
  res.json({ ok: true, item });
});

app.delete('/api/admin/highlights/:id', requireAdmin, (req, res) => {
  db.highlights = db.highlights.filter((h) => h.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

// Admin Official Logos & Assets Manager
app.get('/api/admin/assets', requireAdmin, (req, res) => {
  const manifest = loadManifest();
  const allDefs = [...OFFICIAL_APPS, ...OFFICIAL_CURRENCIES];
  const items = allDefs.map(
    (def) =>
      manifest.items[def.key] || {
        key: def.key, file: def.file, urlPath: `/assets/images/${def.file}`,
        label: def.label, category: def.category, status: 'fallback', source: 'Local Fallback', sourceUrl: '',
      }
  );
  res.json({ ok: true, version: manifest.version || Date.now(), items });
});

app.post('/api/admin/assets/sync', requireAdmin, async (req, res) => {
  try {
    const result = await syncAllOfficialAssets({ force: Boolean(req.body?.force), silent: false });
    addLog('SUCCESS', `Official Assets Synced: ${result.items.filter((x) => x.status === 'official').length}/${result.items.length}`);
    saveDB(db);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/admin/assets/override', requireAdmin, async (req, res) => {
  const { key, imageBase64, imageUrl } = req.body || {};
  const def = [...OFFICIAL_APPS, ...OFFICIAL_CURRENCIES].find((d) => d.key === key);
  if (!def) return res.status(400).json({ ok: false, error: 'Asset key မမှန်ကန်ပါ။' });

  const dest = path.join(__dirname, 'public', 'assets', 'images', def.file);
  let sourceLabel = 'Custom Admin Upload';
  let sourceUrl = '';
  if (imageBase64 && imageBase64.startsWith('data:image/')) {
    const match = imageBase64.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (!match) return res.status(400).json({ ok: false, error: 'Image format error' });
    fs.writeFileSync(dest, Buffer.from(match[1], 'base64'));
  } else if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
    const ok = await downloadImageToFile(imageUrl.trim(), dest);
    if (!ok) return res.status(400).json({ ok: false, error: 'URL မှ ပုံဒေါင်း၍မရပါ။' });
    sourceLabel = 'Custom Direct URL';
    sourceUrl = imageUrl.trim();
  } else {
    return res.status(400).json({ ok: false, error: 'PNG ဖိုင် သို့မဟုတ် URL ထည့်ပါ။' });
  }

  const manifest = loadManifest();
  manifest.items[def.key] = {
    key: def.key, file: def.file, urlPath: `/assets/images/${def.file}`,
    label: def.label, category: def.category, status: 'custom', source: sourceLabel, sourceUrl,
    updatedAt: new Date().toISOString(),
  };
  manifest.version = Date.now();
  saveManifest(manifest);
  saveDB(db);
  res.json({ ok: true, version: manifest.version, item: manifest.items[def.key] });
});

// ---------------------------------------------------------
// SOCKET.IO REAL-TIME ENGINE
// ---------------------------------------------------------
const liveViewerSockets = new Set();

io.on('connection', (socket) => {
  socket.on('live:join', () => {
    liveViewerSockets.add(socket.id);
    io.emit('live:viewers', liveViewerSockets.size);
  });

  socket.on('live:like', () => {
    db.liveMatch.likes = (db.liveMatch.likes || 0) + 1;
    saveDB(db);
    io.emit('live:likes-updated', db.liveMatch.likes);
  });

  socket.on('live:comment', (payload, ack) => {
    const { userId, userName, avatar, text } = payload || {};
    const cleanText = String(text || '').trim().slice(0, 280);
    if (!cleanText) return ack && ack({ ok: false, error: 'မှတ်ချက်စာသား ရေးထည့်ပါ။' });

    const activeBan = getActiveBan(userId);
    if (activeBan) {
      const msg = activeBan.permanent
        ? `သင့်အကောင့်ကို အမြဲတမ်းပိတ်ပင်ထားပါသည်။ (${activeBan.reason})`
        : `သင့်အကောင့်ကို ${activeBan.hours} နာရီ ယာယီပိတ်ထားပါသည်။ (${activeBan.reason})`;
      return ack && ack({ ok: false, error: msg, ban: activeBan });
    }
    if (containsAbuse(cleanText)) {
      return ack && ack({ ok: false, error: 'မသင့်လျော်သော စကားလုံးများ ပါဝင်နေသဖြင့် ပို့ခွင့်မပြုပါ။' });
    }

    const comment = {
      id: `c-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      userId: userId || `GUEST-${socket.id.slice(0, 5)}`,
      userName: String(userName || 'Viewer').trim().slice(0, 32),
      avatar: avatar || '/assets/images/tcg-emblem-blue.png',
      text: cleanText,
      createdAt: new Date().toISOString(),
    };
    db.comments.push(comment);
    if (db.comments.length > 250) db.comments = db.comments.slice(-250);
    saveDB(db);
    io.emit('live:new-comment', comment);
    ack && ack({ ok: true, comment });
  });

  socket.on('disconnect', () => {
    if (liveViewerSockets.has(socket.id)) {
      liveViewerSockets.delete(socket.id);
      io.emit('live:viewers', liveViewerSockets.size);
    }
  });
});

// Clean Page Routes
app.get('/live', (req, res) => res.sendFile(path.join(__dirname, 'public', 'live.html')));
app.get('/tournaments', (req, res) => res.sendFile(path.join(__dirname, 'public', 'tournaments.html')));
app.get('/highlights', (req, res) => res.sendFile(path.join(__dirname, 'public', 'highlights.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/support', (req, res) => res.sendFile(path.join(__dirname, 'public', 'support.html')));
app.get('/auth', (req, res) => res.sendFile(path.join(__dirname, 'public', 'auth.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

server.listen(PORT, () => {
  console.log(`TCG Game Shop v4.0 running at http://localhost:${PORT}`);
  console.log(`Private Admin Center: http://localhost:${PORT}/admin.html (PIN: ${ADMIN_PIN})`);

  const m = loadManifest();
  const synced = Object.values(m.items || {}).filter((x) => x.status === 'official' || x.status === 'custom').length;
  if (synced < 7) {
    syncAllOfficialAssets({ force: false, silent: false }).catch((err) =>
      console.error('[TCG] Background asset sync warning:', err.message)
    );
  }
});
