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
const { generateSupportReply, testGroqConnection } = require('./services/groqAi');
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
app.use(express.json({ limit: '30mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// All API keys & passwords come strictly from Render Environment Variables
function getEnvRuntime() {
  return {
    groqApiKey: process.env.GROQ_API_KEY || '',
    groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    stripeSecretKey: String(process.env.STRIPE_SECRET_KEY || '').trim(),
    supplierMode: process.env.SUPPLIER_MODE || 'manual_verified',
    supplierProvider: process.env.SUPPLIER_PROVIDER || 'custom',
    supplierApiUrl: process.env.SUPPLIER_API_URL || '',
    supplierApiKey: process.env.SUPPLIER_API_KEY || '',
    supplierApiSecret: process.env.SUPPLIER_API_SECRET || '',
    supplierUserId: process.env.SUPPLIER_USER_ID || '',
  };
}

const DEFAULT_DB = {
  remotePairToken: crypto.randomBytes(6).toString('hex').toUpperCase(),
  socialLinks: {
    telegram: '',
    facebook: '',
    tiktok: '',
    viber: '',
  },
  exchangeRates: {
    thbToMmk: 130,
    usdToMmk: 4500,
  },
  banks: [
    { key: 'kbzpay', currency: 'MMK', name: 'KBZPay', logo: '/assets/images/bank-kbzpay.png', fallbackLogo: '/assets/images/bank-kbzpay.svg', accountName: 'TIVO GAMING SHOP', accountNumber: '09-778899001', qrUrl: '', note: 'KBZPay QR Scan သို့မဟုတ် ဖုန်းနံပါတ်ဖြင့် လွှဲနိုင်သည်' },
    { key: 'wavepay', currency: 'MMK', name: 'WavePay', logo: '/assets/images/bank-wavepay.png', fallbackLogo: '/assets/images/bank-wavepay.svg', accountName: 'TIVO GAMING SHOP', accountNumber: '09-965544332', qrUrl: '', note: 'WavePay QR Scan သို့မဟုတ် တိုက်ရိုက်လွှဲနိုင်သည်' },
    { key: 'ayapay', currency: 'MMK', name: 'AYA Pay / AYA Bank', logo: '/assets/images/bank-ayapay.png', fallbackLogo: '/assets/images/bank-ayapay.svg', accountName: 'TIVO GAMING SHOP', accountNumber: '09-421100889', qrUrl: '', note: 'AYA Pay QR Scan နှင့် AYA Mobile Banking လက်ခံသည်' },
    { key: 'cbpay', currency: 'MMK', name: 'CB Pay', logo: '/assets/images/bank-cbpay.png', fallbackLogo: '/assets/images/bank-cbpay.svg', accountName: 'TIVO GAMING SHOP', accountNumber: '0018-6005-0009-4421', qrUrl: '', note: 'CB Pay QR Scan / CB Bank Transfer လက်ခံသည်' },
    { key: 'krungthai', currency: 'THB', name: 'Krungthai Bank', logo: '/assets/images/bank-krungthai.png', fallbackLogo: '/assets/images/bank-krungthai.svg', accountName: 'TIVO GAMING SHOP (KTB)', accountNumber: '980-1-23456-7', promptPayId: '0812345678', qrUrl: '', note: 'ထိုင်းဘတ် (THB) Krungthai Bank / PromptPay QR ဖြင့် 300B, 500B+ လွှဲနိုင်သည်' },
    { key: 'visa', currency: 'USD', name: 'Visa Card', logo: '/assets/images/bank-visa.svg', fallbackLogo: '/assets/images/bank-visa.svg', accountName: 'TIVO GAMING SHOP VISA', accountNumber: 'VISA SECURE GATEWAY', qrUrl: '', note: 'Visa Card (USD) — ကတ်အချက်အလက်ဖြင့် တိုက်ရိုက်ငွေချေစနစ်' },
  ],
  games: [
    {
      key: 'mlbb',
      name: 'Mobile Legends: Bang Bang',
      shortName: 'MLBB',
      eventTag: 'STARLIGHT & RECHARGE EVENT',
      eventTitle: 'MLBB Official Diamond Recharge Event',
      eventSubtitle: 'Weekly Pass + Bonus Diamonds • ၂၄ နာရီ စက္ကန့်ပိုင်းအတွင်း ဝင်ရောက်သည်',
      eventPosterUrl: '',
      subtitle: 'Official Direct Diamonds',
      logo: '/assets/images/game-mlbb.png',
      heroIcon: '/assets/images/item-dia-single.png',
      currencyName: 'Diamonds',
      requiresServerId: true,
      idPlaceholder: '123456789',
      serverPlaceholder: '1234',
      packages: [
        { id: 'ml-wkp', supplierSku: 'mlbb_weekly_pass', title: 'Weekly Diamond Pass', amount: '220 Dia Value', bonus: '7-Day Pass', priceMmk: 7200, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-weekly-pass.png' },
        { id: 'ml-86', supplierSku: 'mlbb_86', title: '86 Diamonds', amount: '78 + 8 Bonus', bonus: 'Instant', priceMmk: 5600, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-single.png' },
        { id: 'ml-172', supplierSku: 'mlbb_172', title: '172 Diamonds', amount: '156 + 16 Bonus', bonus: 'Popular', priceMmk: 11100, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-dia-small.png' },
        { id: 'ml-257', supplierSku: 'mlbb_257', title: '257 Diamonds', amount: '234 + 23 Bonus', bonus: 'Instant', priceMmk: 16500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-small.png' },
        { id: 'ml-344', supplierSku: 'mlbb_344', title: '344 Diamonds', amount: '312 + 32 Bonus', bonus: 'Fast', priceMmk: 22000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-514', supplierSku: 'mlbb_514', title: '514 Diamonds', amount: '468 + 46 Bonus', bonus: 'Instant', priceMmk: 32900, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-706', supplierSku: 'mlbb_706', title: '706 Diamonds', amount: '625 + 81 Bonus', bonus: 'Promo', priceMmk: 46800, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-1412', supplierSku: 'mlbb_1412', title: '1,412 Diamonds', amount: '1,250 + 162 Bonus', bonus: 'Best Value', priceMmk: 88500, discountPct: 0, badge: 'BEST', badgeTone: 'blue', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-2195', supplierSku: 'mlbb_2195', title: '2,195 Diamonds', amount: '1,860 + 335 Bonus', bonus: 'VIP Rate', priceMmk: 136000, discountPct: 0, badge: 'PRO', badgeTone: 'gold', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-3688', supplierSku: 'mlbb_3688', title: '3,688 Diamonds', amount: '3,099 + 589 Bonus', bonus: 'Bulk', priceMmk: 228000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-5532', supplierSku: 'mlbb_5532', title: '5,532 Diamonds', amount: '4,649 + 883 Bonus', bonus: 'Max Pack', priceMmk: 340000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-dia-large.png' },
      ],
    },
    {
      key: 'pubg',
      name: 'PUBG Mobile',
      shortName: 'PUBG',
      eventTag: 'ROYALE PASS A-SERIES EVENT',
      eventTitle: 'PUBG Mobile Official UC & Royale Pass',
      eventSubtitle: 'Global Server Instant UC • Extra Bonus Packs ပါဝင်သည်',
      eventPosterUrl: '',
      subtitle: 'Global Unknown Cash',
      logo: '/assets/images/game-pubg.png',
      heroIcon: '/assets/images/item-uc-small.png',
      currencyName: 'UC',
      requiresServerId: false,
      idPlaceholder: '5123456789',
      serverPlaceholder: '',
      packages: [
        { id: 'pubg-60', supplierSku: 'pubg_60', title: '60 UC', amount: '60 UC Global', bonus: 'Instant', priceMmk: 3800, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-uc-small.png' },
        { id: 'pubg-325', supplierSku: 'pubg_325', title: '325 UC', amount: '300 + 25 Bonus', bonus: 'RP Starter', priceMmk: 18900, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-uc-small.png' },
        { id: 'pubg-660', supplierSku: 'pubg_660', title: '660 UC', amount: '600 + 60 Bonus', bonus: 'Royale Pass', priceMmk: 37500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-1800', supplierSku: 'pubg_1800', title: '1,800 UC', amount: '1,500 + 300 Bonus', bonus: 'Popular', priceMmk: 94500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-3850', supplierSku: 'pubg_3850', title: '3,850 UC', amount: '3,000 + 850 Bonus', bonus: 'Promo', priceMmk: 198000, discountPct: 6, badge: '-6% OFF', badgeTone: 'red', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-8100', supplierSku: 'pubg_8100', title: '8,100 UC', amount: '6,000 + 2,100 Bonus', bonus: 'Pro Squad', priceMmk: 368000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-uc-large.png' },
      ],
    },
    {
      key: 'freefire',
      name: 'Garena Free Fire',
      shortName: 'Free Fire',
      eventTag: 'BOOYAH PASS TOP-UP EVENT',
      eventTitle: 'Garena Free Fire Diamond Event',
      eventSubtitle: 'Weekly Membership + Direct Diamonds • ချက်ချင်းဝင်ရောက်သည်',
      eventPosterUrl: '',
      subtitle: 'Official Direct Diamonds',
      logo: '/assets/images/game-freefire.png',
      heroIcon: '/assets/images/item-ff-dia-small.png',
      currencyName: 'Diamonds',
      requiresServerId: false,
      idPlaceholder: '2145678901',
      serverPlaceholder: '',
      packages: [
        { id: 'ff-wkm', supplierSku: 'ff_weekly', title: 'Weekly Membership', amount: '450 Dia Value', bonus: 'Daily Claim', priceMmk: 6800, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-weekly-pass.png' },
        { id: 'ff-100', supplierSku: 'ff_100', title: '100 Diamonds', amount: '100 + 10 Bonus', bonus: 'Instant', priceMmk: 3900, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-ff-dia-small.png' },
        { id: 'ff-310', supplierSku: 'ff_310', title: '310 Diamonds', amount: '310 + 31 Bonus', bonus: 'Instant', priceMmk: 11500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-ff-dia-small.png' },
        { id: 'ff-520', supplierSku: 'ff_520', title: '520 Diamonds', amount: '520 + 52 Bonus', bonus: 'Popular', priceMmk: 19200, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-1060', supplierSku: 'ff_1060', title: '1,060 Diamonds', amount: '1,060 + 106 Bonus', bonus: 'Promo', priceMmk: 40200, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-2180', supplierSku: 'ff_2180', title: '2,180 Diamonds', amount: '2,180 + 218 Bonus', bonus: 'Best Value', priceMmk: 76500, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-ff-dia-large.png' },
      ],
    },
  ],
  // SEPARATED Regular Live (YouTube / Facebook / TikTok ONLY — NO tournament scoreboard!)
  regularLive: {
    isLive: false,
    title: '',
    description: '',
    activePlatform: 'youtube',
    youtubeUrl: '',
    facebookUrl: '',
    tiktokUrl: '',
    likes: 0,
    reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 },
    userReactions: {},
    updatedAt: new Date().toISOString(),
  },
  regularComments: [],
  // SEPARATED Tournament Match Live (Scoreboard + Record-to-Live + 2-Phone Control)
  liveMatch: {
    isLive: false,
    game: 'Mobile Legends: Bang Bang',
    matchTitle: '',
    formatLabel: '',
    streamUrl: '',
    streamType: 'youtube',
    streamSources: { youtube: '', facebook: '', tiktok: '', hls: '' },
    teamA: { name: '', logo: '/assets/images/team-alpha.svg', score: 0 },
    teamB: { name: '', logo: '/assets/images/team-omega.svg', score: 0 },
    likes: 0,
    reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 },
    userReactions: {},
    recordLiveActive: false,
    multistream: {
      youtube: { enabled: false, serverUrl: 'rtmp://a.rtmp.youtube.com/live2/', streamKey: '' },
      facebook: { enabled: false, serverUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/', streamKey: '' },
      tiktok: { enabled: false, serverUrl: '', streamKey: '' },
    },
    adBanner: {
      title: 'TIVO GAMING SHOP',
      subtitle: '၂၄ နာရီ စိန်နှင့် UC တိုက်ရိုက်ဝယ်ယူနိုင်ပါသည်',
      ctaText: 'အခုဝယ်မည်',
      ctaUrl: '/',
    },
    updatedAt: new Date().toISOString(),
  },
  // ZERO sample tournaments, ZERO sample highlights, ZERO sample comments!
  tournaments: [],
  registrations: [],
  orders: [],
  deposits: [],
  users: [],
  sessions: [],
  pushSubscriptions: [],
  supportThreads: [],
  comments: [],
  reports: [],
  bans: [],
  highlights: [],
  systemLogs: [],
};

function loadDB() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      const merged = { ...DEFAULT_DB, ...raw };
      merged.socialLinks = { ...DEFAULT_DB.socialLinks, ...(raw.socialLinks || {}) };
      merged.regularLive = { ...DEFAULT_DB.regularLive, ...(raw.regularLive || {}) };
      merged.regularComments = Array.isArray(raw.regularComments) ? raw.regularComments : [];
      merged.liveMatch = { ...DEFAULT_DB.liveMatch, ...(raw.liveMatch || {}) };
      ['regularLive', 'liveMatch'].forEach((k) => {
        merged[k].userReactions = merged[k].userReactions && typeof merged[k].userReactions === 'object' ? merged[k].userReactions : {};
        merged[k].reactions = { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0, ...(merged[k].reactions || {}) };
      });
      merged.exchangeRates = { ...DEFAULT_DB.exchangeRates, ...(raw.exchangeRates || {}) };
      const existingBanks = Array.isArray(merged.banks) ? merged.banks : [];
      existingBanks.forEach((b) => {
        if (!b.currency) b.currency = b.key === 'krungthai' ? 'THB' : b.key === 'visa' ? 'USD' : 'MMK';
      });
      DEFAULT_DB.banks.forEach((defB) => {
        if (!existingBanks.find((x) => x.key === defB.key)) existingBanks.push({ ...defB });
      });
      merged.banks = existingBanks;
      return merged;
    }
  } catch (e) {
    console.error('DB load fallback:', e.message);
  }
  saveDB(DEFAULT_DB);
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

function saveDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

let db = loadDB();


const VALID_REACTIONS = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];

function computeReactionSummary(target) {
  const counts = { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 };
  const map = target && target.userReactions && typeof target.userReactions === 'object' ? target.userReactions : {};
  let total = 0;
  for (const val of Object.values(map)) {
    if (counts[val] !== undefined) {
      counts[val] += 1;
      total += 1;
    }
  }
  target.reactions = counts;
  target.likes = total;
  return { likes: total, reactions: counts };
}

function stripRawUrls(text, fallback = '') {
  const cleaned = String(text || '').replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim();
  return cleaned || fallback;
}

function addLog(level, event) {
  db.systemLogs.unshift({ id: `log-${Date.now()}-${Math.floor(Math.random() * 999)}`, level, event, createdAt: new Date().toISOString() });
  if (db.systemLogs.length > 200) db.systemLogs = db.systemLogs.slice(0, 200);
}

function saveBase64Media(base64Str, prefix) {
  if (!base64Str || !base64Str.startsWith('data:')) return null;
  const match = base64Str.match(/^data:(image|video)\/(png|jpeg|jpg|webp|mp4|webm|quicktime);base64,(.+)$/i);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  let ext = match[2].toLowerCase();
  if (ext === 'jpeg') ext = 'jpg';
  if (ext === 'quicktime') ext = 'mov';
  const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), Buffer.from(match[3], 'base64'));
  return { kind, url: `/uploads/${filename}` };
}

function saveBase64Image(base64Str, prefix) {
  if (!base64Str || !base64Str.startsWith('data:image/')) return null;
  const match = base64Str.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,(.+)$/i);
  if (!match) return null;
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase().replace('+xml', '');
  const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), Buffer.from(match[2], 'base64'));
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
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  return { token, expiresAt };
}

function getAuthUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : req.query.token || '';
  if (!token) return null;
  const sess = db.sessions.find((s) => s.token === token && new Date(s.expiresAt).getTime() > Date.now());
  return sess ? db.users.find((u) => u.userId === sess.userId) || null : null;
}

function requireAuth(req, res, next) {
  const u = getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false, requireLogin: true, error: 'အကောင့်ဝင်ရောက်ပြီးမှသာ အသုံးပြုနိုင်ပါသည်။' });
  req.authUser = u;
  return next();
}

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  const remoteToken = req.headers['x-remote-token'] || req.query.remote;
  if (String(pin) === String(ADMIN_PIN)) return next();
  if (remoteToken && String(remoteToken).toUpperCase() === String(db.remotePairToken).toUpperCase()) return next();
  return res.status(401).json({ ok: false, error: 'စကားဝှက် (PIN) မှားယွင်းနေပါသည်။' });
}


// Direct Binary Video/Image Upload (supports MP4/WebM/MOV/PNG/JPG up to 80MB without base64 bloat)
app.post('/api/admin/upload-media', requireAdmin, express.raw({ type: '*/*', limit: '80mb' }), (req, res) => {
  try {
    if (!req.body || !Buffer.isBuffer(req.body) || req.body.length < 16) {
      return res.status(400).json({ ok: false, error: 'ဖိုင်မတွေ့ပါ။' });
    }
    const rawName = String(req.headers['x-file-name'] || 'media.mp4');
    const ctype = String(req.headers['content-type'] || '').toLowerCase();
    let ext = (path.extname(rawName) || '').replace('.', '').toLowerCase();
    if (!/^(mp4|webm|mov|m4v|png|jpg|jpeg|webp)$/.test(ext)) {
      if (ctype.includes('webm')) ext = 'webm';
      else if (ctype.includes('quicktime')) ext = 'mov';
      else if (ctype.includes('video')) ext = 'mp4';
      else if (ctype.includes('png')) ext = 'png';
      else if (ctype.includes('webp')) ext = 'webp';
      else ext = 'jpg';
    }
    const kind = /^(mp4|webm|mov|m4v)$/.test(ext) ? 'video' : 'image';
    const fname = `up-${kind}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, fname), req.body);
    res.json({ ok: true, kind, url: `/uploads/${fname}`, size: req.body.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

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

function normalizeSocialUrl(platform, raw) {
  const v = String(raw || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v) || /^viber:\/\//i.test(v)) return v;
  const clean = v.replace(/^@/, '');
  if (platform === 'telegram') return `https://t.me/${clean}`;
  if (platform === 'tiktok') return `https://www.tiktok.com/@${clean}`;
  if (platform === 'facebook') return `https://www.facebook.com/${clean}`;
  if (platform === 'viber') return `viber://chat?number=${encodeURIComponent(v)}`;
  return v;
}

function removeDeadPush(endpoint) {
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.subscription?.endpoint !== endpoint);
  saveDB(db);
}

async function notifyAdminsPush({ title, body, url = '/admin.html', tag = 'tivo-admin' }) {
  const subs = db.pushSubscriptions.filter((s) => s.role === 'admin' && s.prefs?.enabled !== false);
  if (!subs.length) return 0;
  return pushService.sendPushToSubscriptions(subs, { title, body, url, tag }, removeDeadPush);
}

async function notifyUsersPush({ eventType, prefKey, targetUserId = null, ctx = {}, url = '/' }) {
  const subs = db.pushSubscriptions.filter((s) => {
    if (s.role !== 'user' || s.prefs?.enabled === false) return false;
    if (prefKey && s.prefs?.[prefKey] === false) return false;
    if (targetUserId && s.userId !== targetUserId) return false;
    return true;
  });
  if (!subs.length) return 0;
  return pushService.sendPushToSubscriptions(
    subs,
    (sub) => pushService.buildLocalizedPayload(eventType, sub.lang || 'my', ctx, url, `${eventType}-${Date.now()}`),
    removeDeadPush
  );
}

function withAssetVersion(url, v) {
  if (!url || !url.startsWith('/assets/images/')) return url;
  return `${url.split('?')[0]}?v=${v}`;
}

// ---------------------------------------------------------
// AUTH APIs
// ---------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  const { name, email, phone, password, lang } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!name || String(name).trim().length < 2) return res.status(400).json({ ok: false, error: 'အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ။' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return res.status(400).json({ ok: false, error: 'Gmail လိပ်စာ မှန်ကန်စွာ ထည့်ပါ။' });
  if (!password || String(password).length < 6) return res.status(400).json({ ok: false, error: 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။' });
  if (db.users.find((u) => u.email === cleanEmail)) return res.status(409).json({ ok: false, error: 'ဤ Gmail ဖြင့် အကောင့်ရှိပြီးသားဖြစ်ပါသည်။' });

  const user = {
    userId: `T4-${Math.floor(100000 + Math.random() * 900000)}`,
    name: String(name).trim(),
    email: cleanEmail,
    phone: String(phone || '').trim(),
    passwordHash: await bcrypt.hash(String(password), 10),
    authProvider: 'email',
    avatar: '/assets/images/tivo-logo.svg',
    mlbbId: '', mlbbServer: '', pubgId: '', ffId: '',
    lang: lang || 'my',
    notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
    walletBalanceMmk: 0,
    walletHistory: [],
    inbox: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.users.unshift(user);
  const sess = createSession(user.userId);
  saveDB(db);
  res.json({ ok: true, token: sess.token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = db.users.find((u) => u.email === String(email || '').trim().toLowerCase());
  if (!user || !user.passwordHash || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    return res.status(401).json({ ok: false, error: 'Gmail သို့မဟုတ် Password မှားယွင်းနေပါသည်။' });
  }
  const sess = createSession(user.userId);
  saveDB(db);
  res.json({ ok: true, token: sess.token, user: sanitizeUser(user) });
});

app.post('/api/auth/google', async (req, res) => {
  const { credential } = req.body || {};
  if (!credential) return res.status(400).json({ ok: false, error: 'Google token missing' });
  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!r.ok) return res.status(401).json({ ok: false, error: 'Google Login မအောင်မြင်ပါ။' });
    const g = await r.json();
    const email = String(g.email || '').toLowerCase();
    let user = db.users.find((u) => u.email === email);
    if (!user) {
      user = {
        userId: `T4-${Math.floor(100000 + Math.random() * 900000)}`,
        name: g.name || email.split('@')[0],
        email, phone: '', passwordHash: '', authProvider: 'google',
        avatar: g.picture || '/assets/images/tivo-logo.svg',
        mlbbId: '', mlbbServer: '', pubgId: '', ffId: '', lang: 'my',
        notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
        walletBalanceMmk: 0, walletHistory: [], inbox: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      db.users.unshift(user);
    }
    const sess = createSession(user.userId);
    saveDB(db);
    res.json({ ok: true, token: sess.token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/auth/me', (req, res) => {
  const u = getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false });
  res.json({ ok: true, user: sanitizeUser(u) });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const tok = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (tok) { db.sessions = db.sessions.filter((s) => s.token !== tok); saveDB(db); }
  res.json({ ok: true });
});

app.post('/api/auth/change-password', async (req, res) => {
  const u = getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false, error: 'အကောင့်အရင်ဝင်ထားရန် လိုအပ်ပါသည်။' });
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) return res.status(400).json({ ok: false, error: 'Password အသစ် အနည်းဆုံး ၆ လုံး ထည့်ပါ။' });
  if (u.passwordHash && !(await bcrypt.compare(String(currentPassword || ''), u.passwordHash))) {
    return res.status(400).json({ ok: false, error: 'လက်ရှိ Password မှားယွင်းနေပါသည်။' });
  }
  u.passwordHash = await bcrypt.hash(String(newPassword), 10);
  u.updatedAt = new Date().toISOString();
  saveDB(db);
  res.json({ ok: true, message: 'Password ပြောင်းလဲပြီးပါပြီ။' });
});

app.post('/api/profile', requireAuth, (req, res) => {
  const authUser = getAuthUser(req);
  const { userId, name, phone, avatarBase64, mlbbId, mlbbServer, pubgId, ffId, lang, notifyPrefs } = req.body || {};
  if (!name || String(name).trim().length < 2) return res.status(400).json({ ok: false, error: 'အမည် ထည့်ပါ။' });
  let profile = authUser || (userId ? db.users.find((u) => u.userId === userId) : null);
  const savedAvatar = avatarBase64 ? saveBase64Image(avatarBase64, 'avatar') : null;
  if (!profile) {
    profile = {
      userId: `T4-${Math.floor(100000 + Math.random() * 900000)}`,
      name: String(name).trim(), email: '', phone: String(phone || '').trim(),
      avatar: savedAvatar || '/assets/images/tivo-logo.svg',
      mlbbId: String(mlbbId || '').trim(), mlbbServer: String(mlbbServer || '').trim(),
      pubgId: String(pubgId || '').trim(), ffId: String(ffId || '').trim(),
      lang: lang || 'my', notifyPrefs: notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true },
      walletBalanceMmk: 0, walletHistory: [], inbox: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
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
// PUSH NOTIFICATIONS
// ---------------------------------------------------------
app.get('/api/push/vapid-public-key', (req, res) => res.json({ ok: true, publicKey: pushService.getPublicKey() }));
app.post('/api/push/subscribe', (req, res) => {
  const { subscription, role, userId, lang, prefs, adminPin } = req.body || {};
  if (!subscription?.endpoint) return res.status(400).json({ ok: false });
  const actualRole = role === 'admin' && String(adminPin) === String(ADMIN_PIN) ? 'admin' : 'user';
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.subscription?.endpoint !== subscription.endpoint);
  db.pushSubscriptions.push({ role: actualRole, userId: userId || 'GUEST', lang: lang || 'my', prefs: prefs || { enabled: true, live: true, orders: true, tournaments: true }, subscription, updatedAt: new Date().toISOString() });
  saveDB(db);
  res.json({ ok: true });
});
app.post('/api/push/unsubscribe', (req, res) => {
  if (req.body?.endpoint) { db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.subscription?.endpoint !== req.body.endpoint); saveDB(db); }
  res.json({ ok: true });
});

// ---------------------------------------------------------

function pushToUserInbox(targetUserId, { title, body, url = '/', type = 'notice' }) {
  const item = {
    id: `nt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    title: String(title || 'TIVO Gaming Shop'),
    body: String(body || ''),
    url,
    type,
    read: false,
    createdAt: new Date().toISOString(),
  };
  let count = 0;
  db.users.forEach((u) => {
    if (!targetUserId || u.userId === targetUserId) {
      u.inbox = Array.isArray(u.inbox) ? u.inbox : [];
      u.inbox.unshift({ ...item });
      if (u.inbox.length > 60) u.inbox = u.inbox.slice(0, 60);
      count += 1;
    }
  });
  saveDB(db);
  io.emit('notification:new', { targetUserId: targetUserId || 'ALL', item });
  return count;
}

app.get('/api/notifications', requireAuth, (req, res) => {
  const list = Array.isArray(req.authUser.inbox) ? req.authUser.inbox : [];
  const unread = list.filter((x) => !x.read).length;
  res.json({ ok: true, items: list, unread });
});

app.post('/api/notifications/read', requireAuth, (req, res) => {
  const list = Array.isArray(req.authUser.inbox) ? req.authUser.inbox : [];
  list.forEach((x) => { x.read = true; });
  saveDB(db);
  res.json({ ok: true, unread: 0 });
});

// PUBLIC STORE, LIVE, TOURNAMENTS, HIGHLIGHTS & SUPPORT
// ---------------------------------------------------------
app.get('/api/bootstrap', (req, res) => {
  const m = loadManifest();
  const v = m.version || 1;
  const env = getEnvRuntime();
  const games = db.games.map((g) => ({
    ...g,
    logo: withAssetVersion(g.logo, v),
    packages: g.packages.map((p) => ({ ...p, icon: withAssetVersion(p.icon, v), finalPriceMmk: calcFinalPrice(p) })),
  }));
  const banks = db.banks.map((b) => {
    const defB = DEFAULT_DB.banks.find((x) => x.key === b.key) || {};
    let logo = b.logo || defB.logo || `/assets/images/bank-${b.key}.svg`;
    if (logo.startsWith('/assets/images/') && logo.endsWith('.png')) {
      const fp = path.join(__dirname, 'public', logo.replace(/^\//, ''));
      if (!fs.existsSync(fp) || fs.statSync(fp).size < 1200) {
        logo = defB.fallbackLogo || `/assets/images/bank-${b.key}.svg`;
      }
    }
    return {
      ...defB,
      ...b,
      currency: b.currency || defB.currency || (b.key === 'krungthai' ? 'THB' : b.key === 'visa' ? 'USD' : 'MMK'),
      logo: withAssetVersion(logo, v),
    };
  });
  // Social links returned as direct clickable URLs ONLY (never usernames!)
  const socialUrls = {
    telegram: normalizeSocialUrl('telegram', db.socialLinks.telegram),
    facebook: normalizeSocialUrl('facebook', db.socialLinks.facebook),
    tiktok: normalizeSocialUrl('tiktok', db.socialLinks.tiktok),
    viber: normalizeSocialUrl('viber', db.socialLinks.viber),
  };
  res.json({
    ok: true,
    googleClientId: env.googleClientId,
    stripeReady: Boolean(env.stripeSecretKey),
    exchangeRates: db.exchangeRates,
    games,
    banks,
    socialUrls,
    viewerCount: liveViewerSockets.size,
  });
});

app.post('/api/verify-id', async (req, res) => {
  const { gameKey, gameId, serverId } = req.body || {};
  const cleanId = String(gameId || '').replace(/[^0-9A-Za-z]/g, '').trim();
  const cleanServer = String(serverId || '').replace(/[^0-9]/g, '').trim();
  const game = db.games.find((g) => g.key === gameKey);
  if (!game) return res.status(400).json({ ok: false, error: 'ဂိမ်းအမျိုးအစား ရွေးချယ်ပါ။' });
  if (cleanId.length < 5) return res.status(400).json({ ok: false, error: 'Game ID အနည်းဆုံး ၅ လုံး မှန်ကန်စွာ ထည့်ပါ။' });
  if (game.requiresServerId && cleanServer.length < 3) {
    return res.status(400).json({ ok: false, error: 'Server / Zone ID (အနည်းဆုံး ၃ လုံး) ထည့်ပါ။' });
  }

  let nickname = null;
  let region = gameKey === 'mlbb' ? 'Myanmar / SEA' : 'Global Server';

  // Attempt live nickname lookup via public game-check API with short timeout
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    let lookupUrl = '';
    if (gameKey === 'mlbb') {
      lookupUrl = `https://api.isan.eu.org/nickname/ml?id=${encodeURIComponent(cleanId)}&zone=${encodeURIComponent(cleanServer)}`;
    } else if (gameKey === 'freefire') {
      lookupUrl = `https://api.isan.eu.org/nickname/ff?id=${encodeURIComponent(cleanId)}`;
    }
    if (lookupUrl) {
      const r = await fetch(lookupUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) {
        const j = await r.json().catch(() => null);
        if (j && j.success && j.name) {
          nickname = String(j.name).trim();
        }
      }
    } else {
      clearTimeout(timer);
    }
  } catch (_) {}

  const authUser = getAuthUser(req);
  const displayName = nickname || (authUser && !authUser.isGuest ? `${authUser.name} (${game.shortName})` : `Player_${cleanId.slice(-4)}`);
  const verifiedSource = nickname ? 'Live Game Server Verified' : 'ID Format Verified';

  res.json({
    ok: true,
    statusText: game.requiresServerId ? `ID ${cleanId} (${cleanServer}) စစ်ဆေးပြီးပါပြီ` : `ID ${cleanId} စစ်ဆေးပြီးပါပြီ`,
    profile: {
      gameKey: game.key,
      gameName: game.name,
      gameLogo: game.logo,
      nickname: displayName,
      gameId: cleanId,
      serverId: cleanServer,
      region,
      verifiedSource,
      isLiveNickname: Boolean(nickname),
    },
  });
});


// ---------------------------------------------------------

// ---------------------------------------------------------
// THAI PROMPTPAY EMVCo QR GENERATOR (Real Scannable QR Payload for Krungthai / Thai Banks)
// ---------------------------------------------------------
function crc16Ccitt(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function buildPromptPayPayload(target, amountThb) {
  const digits = String(target || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  let targetField = '';
  if (digits.length === 13) {
    targetField = `0213${digits}`;
  } else {
    const phone = digits.startsWith('0') ? `0066${digits.slice(1)}` : digits.startsWith('66') ? `00${digits}` : `0066${digits}`;
    targetField = `01${String(phone.length).padStart(2, '0')}${phone}`;
  }
  const aid = '0016A000000677010111';
  const merch = `${aid}${targetField}`;
  const f29 = `29${String(merch.length).padStart(2, '0')}${merch}`;
  const amtNum = Number(amountThb || 0);
  const f54 = amtNum > 0 ? (() => { const s = amtNum.toFixed(2); return `54${String(s.length).padStart(2, '0')}${s}`; })() : '';
  const body = `0002010102${amtNum > 0 ? '12' : '11'}${f29}5802TH5303764${f54}6304`;
  return `${body}${crc16Ccitt(body)}`;
}

app.get('/api/payments/qr-payload', requireAuth, (req, res) => {
  const bankKey = String(req.query.bankKey || 'krungthai');
  const amount = Number(req.query.amount || 0);
  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(404).json({ ok: false, error: 'Bank not found' });
  let qrData = '';
  if (bankKey === 'krungthai') {
    qrData = buildPromptPayPayload(bank.promptPayId || bank.accountNumber, amount);
  } else {
    qrData = `${bank.name}|${bank.accountNumber}|${bank.accountName}|${amount > 0 ? amount : ''}`;
  }
  res.json({ ok: true, bankKey, qrUrl: bank.qrUrl || '', qrData });
});

// ---------------------------------------------------------
// REAL VISA CARD PAYMENT GATEWAY (Stripe Checkout when STRIPE_SECRET_KEY is configured)
// ---------------------------------------------------------
app.post('/api/payments/visa-checkout', requireAuth, async (req, res) => {
  const env = getEnvRuntime();
  if (!env.stripeSecretKey) {
    return res.json({ ok: false, mode: 'manual', error: 'Stripe Key not set — using Verified Visa Reference mode.' });
  }
  const { kind, amountUsd, amountMmk, description, meta } = req.body || {};
  const usd = Math.max(1, Number(amountUsd || 0));
  const cents = Math.round(usd * 100);
  const origin = req.headers.origin || `${req.protocol}://${req.get('host')}`;
  try {
    const params = new URLSearchParams();
    params.append('mode', 'payment');
    params.append('payment_method_types[0]', 'card');
    params.append('line_items[0][price_data][currency]', 'usd');
    params.append('line_items[0][price_data][product_data][name]', description || 'TIVO Gaming Shop Wallet Top-Up');
    params.append('line_items[0][price_data][unit_amount]', String(cents));
    params.append('line_items[0][quantity]', '1');
    params.append('success_url', `${origin}/?visa_session={CHECKOUT_SESSION_ID}`);
    params.append('cancel_url', `${origin}/?visa_cancel=1`);
    params.append('metadata[userId]', req.authUser.userId);
    params.append('metadata[kind]', kind || 'deposit');
    params.append('metadata[amountMmk]', String(Math.round(Number(amountMmk) || 0)));
    if (meta) params.append('metadata[meta]', JSON.stringify(meta).slice(0, 450));

    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.stripeSecretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const j = await r.json();
    if (!r.ok || !j.url) return res.status(400).json({ ok: false, error: j?.error?.message || 'Stripe Checkout error' });
    res.json({ ok: true, mode: 'stripe', checkoutUrl: j.url, sessionId: j.id });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/payments/visa-verify', requireAuth, async (req, res) => {
  const env = getEnvRuntime();
  const sid = String(req.query.session_id || '').trim();
  if (!env.stripeSecretKey || !sid) return res.status(400).json({ ok: false });
  try {
    const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sid)}`, {
      headers: { Authorization: `Bearer ${env.stripeSecretKey}` },
    });
    const j = await r.json();
    if (!r.ok || j.payment_status !== 'paid') return res.status(400).json({ ok: false, error: 'Payment not completed yet.' });
    const already = (db.deposits || []).find((d) => d.txnId === sid);
    if (already) return res.json({ ok: true, deposit: already, balanceMmk: req.authUser.walletBalanceMmk });
    const amtMmk = Math.round(Number(j.metadata?.amountMmk || 0));
    const user = req.authUser;
    user.walletBalanceMmk = Number(user.walletBalanceMmk || 0) + amtMmk;
    user.walletHistory = user.walletHistory || [];
    user.walletHistory.unshift({
      id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk: amtMmk, balanceAfter: user.walletBalanceMmk,
      note: `Visa Card Auto Top-Up ($${(j.amount_total / 100).toFixed(2)} USD)`, createdAt: new Date().toISOString(),
    });
    const dep = {
      id: `DEP-${Date.now().toString().slice(-6)}`, userId: user.userId, userName: user.name,
      amountMmk: amtMmk, currency: 'USD', paidDisplay: `$${(j.amount_total / 100).toFixed(2)} USD`,
      bankName: 'Visa Card (Stripe)', txnId: sid, senderName: user.name, slipUrl: null,
      status: 'APPROVED', statusNote: 'Visa Card ငွေချေမှု အောင်မြင်ပြီး Wallet ထဲ အလိုအလျောက် ဝင်ရောက်ပြီးပါပြီ။',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    db.deposits = db.deposits || [];
    db.deposits.unshift(dep);
    saveDB(db);
    io.emit('wallet:updated', { userId: user.userId, balanceMmk: user.walletBalanceMmk });
    res.json({ ok: true, deposit: dep, balanceMmk: user.walletBalanceMmk });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// WALLET & DEPOSIT APIs (10,000 MMK - 1,000,000 MMK, Persistent Balance)
// ---------------------------------------------------------
app.get('/api/wallet/summary', requireAuth, (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId;
  const user = db.users.find((u) => u.userId === uid);
  const deposits = uid ? (db.deposits || []).filter((d) => d.userId === uid).slice(0, 30) : [];
  res.json({
    ok: true,
    balanceMmk: Number(user?.walletBalanceMmk || 0),
    history: (user?.walletHistory || []).slice(0, 30),
    deposits,
  });
});

app.post('/api/wallet/deposit', requireAuth, (req, res) => {
  const authUser = req.authUser;
  const { amountMmk, currency, paidAmount, bankKey, txnId, senderName, slipBase64, cardLast4 } = req.body || {};
  const uid = authUser.userId;
  const cur = String(currency || 'MMK').toUpperCase();
  const rates = db.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
  let amount = Math.round(Number(amountMmk) || 0);
  if (cur === 'THB' && Number(paidAmount) > 0) amount = Math.round(Number(paidAmount) * rates.thbToMmk);
  if (cur === 'USD' && Number(paidAmount) > 0) amount = Math.round(Number(paidAmount) * rates.usdToMmk);

  if (amount < 10000 || amount > 1000000) {
    return res.status(400).json({ ok: false, error: 'ငွေဖြည့်ပမာဏသည် အနည်းဆုံး 10,000 MMK မှ အများဆုံး 1,000,000 MMK (၁၀ သိန်း) အတွင်း ဖြစ်ရပါမည်။' });
  }
  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(400).json({ ok: false, error: 'ငွေလွှဲဘဏ် / Visa Card ရွေးချယ်ပါ။' });
  if (cur === 'THB' && bank.key !== 'krungthai') {
    return res.status(400).json({ ok: false, error: 'ထိုင်းဘတ် (THB) အတွက် Krungthai Bank တစ်ခုတည်းသာ လက်ခံပါသည်။' });
  }
  if (cur === 'USD' && bank.key !== 'visa') {
    return res.status(400).json({ ok: false, error: 'USD အတွက် Visa Card ကို ရွေးချယ်ပါ။' });
  }
  const paidDisplay = cur === 'THB'
    ? `${(Number(paidAmount) || +(amount / rates.thbToMmk).toFixed(2)).toLocaleString()} THB`
    : cur === 'USD'
    ? `$${(Number(paidAmount) || +(amount / rates.usdToMmk).toFixed(2)).toLocaleString()} USD`
    : `${amount.toLocaleString()} MMK`;

  const combinedExisting = [...(db.orders || []), ...(db.deposits || [])];
  const validation = validateOrderSubmission(
    { gameId: uid, serverId: '', pkg: { id: 'deposit', priceMmk: amount }, bankKey, txnId, senderName, slipBase64, isVisaCard: bank.key === 'visa' },
    combinedExisting
  );
  if (!validation.ok) return res.status(400).json({ ok: false, error: validation.errors.join(' ') });

  const dep = {
    id: `DEP-${Date.now().toString().slice(-6)}`,
    userId: uid,
    userName: authUser?.name || senderName || uid,
    amountMmk: amount,
    currency: cur,
    paidDisplay,
    bankName: cardLast4 ? `Visa •••• ${String(cardLast4).slice(-4)}` : bank.name,
    txnId: validation.cleanTxn,
    senderName: String(senderName).trim(),
    slipUrl: saveBase64Image(slipBase64, 'dep-slip'),
    slipHash: validation.slipHash,
    status: 'PENDING_VERIFICATION',
    statusNote: 'ငွေလွှဲပြေစာ စစ်ဆေးနေပါသည်။ အတည်ပြုပြီးသည်နှင့် Wallet ထဲ အလိုအလျောက် ဝင်ရောက်ပါမည်။',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.deposits = db.deposits || [];
  db.deposits.unshift(dep);
  addLog('INFO', `Wallet ငွေဖြည့် ${dep.id}: ${dep.userName} (${amount.toLocaleString()} MMK)`);
  saveDB(db);
  io.emit('admin:new-deposit', dep);
  notifyAdminsPush({ title: `Wallet ငွေဖြည့်အသစ် ${dep.id}`, body: `${dep.userName} • ${amount.toLocaleString()} MMK (${bank.name})` });
  res.json({ ok: true, deposit: dep });
});

app.post('/api/admin/deposits/:id/approve', requireAdmin, (req, res) => {
  const dep = (db.deposits || []).find((d) => d.id === req.params.id);
  if (!dep) return res.status(404).json({ ok: false });
  if (dep.status === 'APPROVED') return res.json({ ok: true, deposit: dep });
  const user = db.users.find((u) => u.userId === dep.userId);
  if (!user) return res.status(404).json({ ok: false, error: 'User account not found' });

  user.walletBalanceMmk = Number(user.walletBalanceMmk || 0) + Number(dep.amountMmk || 0);
  user.walletHistory = user.walletHistory || [];
  user.walletHistory.unshift({
    id: `wh-${Date.now()}`,
    type: 'CREDIT',
    amountMmk: dep.amountMmk,
    balanceAfter: user.walletBalanceMmk,
    note: `Wallet ငွေဖြည့် (${dep.bankName} • ${dep.id})`,
    createdAt: new Date().toISOString(),
  });
  dep.status = 'APPROVED';
  dep.statusNote = `အတည်ပြုပြီး — Wallet ထဲ ${dep.amountMmk.toLocaleString()} MMK ထည့်သွင်းပြီးပါပြီ။`;
  dep.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit('wallet:updated', { userId: user.userId, balanceMmk: user.walletBalanceMmk });
  pushToUserInbox(user.userId, { title: `Wallet ငွေဖြည့် ${dep.id} အောင်မြင်ပါပြီ`, body: `Wallet ထဲ ${dep.amountMmk.toLocaleString()} MMK ဝင်ရောက်ပြီး (လက်ကျန်: ${user.walletBalanceMmk.toLocaleString()} MMK)`, url: '/', type: 'wallet' });
  notifyUsersPush({
    eventType: 'support_reply',
    prefKey: 'orders',
    targetUserId: user.userId,
    ctx: { preview: `Wallet ငွေဖြည့် ${dep.amountMmk.toLocaleString()} MMK အောင်မြင်ပါပြီ! လက်ကျန်ငွေ: ${user.walletBalanceMmk.toLocaleString()} MMK` },
    url: '/',
  });
  res.json({ ok: true, deposit: dep, balanceMmk: user.walletBalanceMmk });
});

app.post('/api/admin/deposits/:id/reject', requireAdmin, (req, res) => {
  const dep = (db.deposits || []).find((d) => d.id === req.params.id);
  if (!dep) return res.status(404).json({ ok: false });
  dep.status = 'REJECTED';
  dep.statusNote = req.body.reason || 'ငွေလွှဲပြေစာ အတု သို့မဟုတ် ငွေမဝင်ရောက်ပါ။';
  dep.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit('wallet:updated', { userId: dep.userId });
  notifyUsersPush({
    eventType: 'order_rejected',
    prefKey: 'orders',
    targetUserId: dep.userId,
    ctx: { orderId: dep.id, reason: dep.statusNote },
    url: '/',
  });
  res.json({ ok: true, deposit: dep });
});

app.post('/api/orders', requireAuth, async (req, res) => {
  const { gameKey, gameId, serverId, packageId, bankKey, currency, txnId, senderName, slipBase64, cardLast4, userId, payMethod, quantity } = req.body || {};
  const authUser = getAuthUser(req);
  const game = db.games.find((g) => g.key === gameKey);
  const pkg = game?.packages.find((p) => p.id === packageId);
  if (!game || !pkg) return res.status(400).json({ ok: false, error: 'ဂိမ်းနှင့် Package ရွေးချယ်ပါ။' });

  const qty = Math.min(20, Math.max(1, Math.round(Number(quantity) || 1)));
  const unitPrice = calcFinalPrice(pkg);
  const finalPrice = unitPrice * qty;
  const qtyLabel = qty > 1 ? `${pkg.title} × ${qty}` : pkg.title;

  // WALLET PAYMENT (Instant deduction, remaining balance kept permanently!)
  if (payMethod === 'wallet') {
    if (!authUser) return res.status(401).json({ ok: false, error: 'Wallet ဖြင့်ဝယ်ယူရန် အကောင့်အရင်ဝင်ထားရန် လိုအပ်ပါသည်။' });
    const cleanGid = String(gameId || '').trim();
    if (cleanGid.length < 4) return res.status(400).json({ ok: false, error: 'Game ID မှန်ကန်စွာ ထည့်ပါ။' });
    const bal = Number(authUser.walletBalanceMmk || 0);
    if (bal < finalPrice) {
      return res.status(400).json({ ok: false, error: `Wallet လက်ကျန်ငွေ (${bal.toLocaleString()} MMK) မလုံလောက်ပါ။ ကျေးဇူးပြု၍ ငွေထပ်ဖြည့်ပါ။` });
    }
    authUser.walletBalanceMmk = bal - finalPrice;
    authUser.walletHistory = authUser.walletHistory || [];
    const order = {
      id: `T4-${Date.now().toString().slice(-6)}`,
      userId: authUser.userId,
      gameKey: game.key, gameName: game.shortName,
      gameId: cleanGid, serverId: String(serverId || '').trim(),
      packageId: pkg.id, supplierSku: pkg.supplierSku || pkg.id,
      packageTitle: qtyLabel, packageAmount: pkg.amount, quantity: qty,
      priceMmk: finalPrice, bankName: 'TIVO Wallet',
      txnId: `WALLET-${Date.now().toString().slice(-6)}`, senderName: authUser.name,
      slipUrl: null, slipHash: null,
      status: 'PENDING_VERIFICATION',
      statusNote: `Wallet မှ ${finalPrice.toLocaleString()} MMK နှုတ်ယူပြီးပါပြီ (လက်ကျန်: ${authUser.walletBalanceMmk.toLocaleString()} MMK)။ ဂိမ်းထဲပို့ဆောင်နေပါသည်။`,
      supplierRef: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    authUser.walletHistory.unshift({
      id: `wh-${Date.now()}`,
      type: 'DEBIT',
      amountMmk: finalPrice,
      balanceAfter: authUser.walletBalanceMmk,
      note: `${game.shortName} ${qtyLabel} (ID: ${cleanGid})`,
      createdAt: new Date().toISOString(),
    });
    const env = getEnvRuntime();
    if (env.supplierMode === 'live_api' && env.supplierApiKey) {
      try {
        const dlv = await deliverTopUpOrder(order, env);
        order.status = 'DELIVERED';
        order.supplierRef = dlv.supplierRef;
        order.statusNote = `Wallet ဖြင့်ဝယ်ယူပြီး ဂိမ်းထဲတိုက်ရိုက်ပို့ဆောင်ပြီးပါပြီ (${dlv.supplierRef})`;
      } catch (e) {
        order.statusNote = `Wallet မှ ငွေနှုတ်ပြီးပါပြီ — TIVO ဝန်ဆောင်မှုအဖွဲ့မှ ဂိမ်းထဲပို့ဆောင်ပေးနေပါသည်။`;
      }
    }
    db.orders.unshift(order);
    saveDB(db);
    io.emit('admin:new-order', order);
    io.emit('wallet:updated', { userId: authUser.userId, balanceMmk: authUser.walletBalanceMmk });
    notifyAdminsPush({ title: `Wallet အော်ဒါအသစ် ${order.id}`, body: `${order.gameName} ${order.packageTitle} (ID: ${order.gameId})` });
    return res.json({ ok: true, order, balanceMmk: authUser.walletBalanceMmk });
  }

  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(400).json({ ok: false, error: 'ငွေလွှဲဘဏ် / Visa Card ရွေးချယ်ပါ။' });
  const orderCur = String(currency || bank.currency || 'MMK').toUpperCase();
  if (orderCur === 'THB' && bank.key !== 'krungthai') return res.status(400).json({ ok: false, error: 'ထိုင်းဘတ် (THB) အတွက် Krungthai Bank တစ်ခုတည်းသာ လက်ခံပါသည်။' });
  const rates = db.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
  const paidDisplay = orderCur === 'THB'
    ? `${(finalPrice / rates.thbToMmk).toFixed(2)} THB`
    : orderCur === 'USD'
    ? `$${(finalPrice / rates.usdToMmk).toFixed(2)} USD`
    : `${finalPrice.toLocaleString()} MMK`;

  const validation = validateOrderSubmission({ gameId, serverId, pkg, bankKey, txnId, senderName, slipBase64, isVisaCard: bank.key === 'visa' }, [...db.orders, ...(db.deposits || [])]);
  if (!validation.ok) return res.status(400).json({ ok: false, error: validation.errors.join(' ') });

  const order = {
    id: `T4-${Date.now().toString().slice(-6)}`,
    userId: authUser?.userId || userId || 'GUEST',
    gameKey: game.key, gameName: game.shortName,
    gameId: String(gameId).trim(), serverId: String(serverId || '').trim(),
    packageId: pkg.id, supplierSku: pkg.supplierSku || pkg.id,
    packageTitle: qtyLabel, packageAmount: pkg.amount, quantity: qty,
    priceMmk: finalPrice, currency: orderCur, paidDisplay, bankName: cardLast4 ? `Visa •••• ${String(cardLast4).slice(-4)}` : bank.name,
    txnId: validation.cleanTxn, senderName: String(senderName).trim(),
    slipUrl: saveBase64Image(slipBase64, 'slip'), slipHash: validation.slipHash,
    status: 'PENDING_VERIFICATION',
    statusNote: 'ငွေလွှဲပြေစာ စစ်ဆေးနေပါသည်။ အတည်ပြုပြီးသည်နှင့် ဂိမ်းထဲပို့ဆောင်ပေးပါမည်။',
    supplierRef: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.orders.unshift(order);
  addLog('INFO', `အော်ဒါအသစ် ${order.id}: ${order.gameName} ${order.packageTitle}`);
  saveDB(db);
  io.emit('admin:new-order', order);
  notifyAdminsPush({ title: `အော်ဒါအသစ် ${order.id}`, body: `${order.gameName} ${order.packageTitle} (${order.priceMmk.toLocaleString()} MMK)` });
  res.json({ ok: true, order });
});

app.get('/api/orders/track', requireAuth, (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId;
  const oid = req.query.orderId;
  const list = oid
    ? db.orders.filter((o) => o.id.toUpperCase() === String(oid).trim().toUpperCase())
    : uid
    ? db.orders.filter((o) => o.userId === uid)
    : [];
  res.json({ ok: true, orders: list.slice(0, 30) });
});

// Tournaments (Only active Admin posts!)
app.get('/api/tournaments', (req, res) => {
  const m = loadManifest();
  const v = m.version || 1;
  res.json({
    ok: true,
    tournaments: db.tournaments.filter((t) => t.active),
    banks: db.banks.map((b) => ({ ...b, logo: withAssetVersion(b.logo, v) })),
  });
});

app.post('/api/tournaments/:id/register', requireAuth, async (req, res) => {
  const t = db.tournaments.find((x) => x.id === req.params.id && x.active);
  if (!t) return res.status(404).json({ ok: false, error: 'လက်ရှိဖွင့်ထားသော ပြိုင်ပွဲ မတွေ့ပါ။' });

  const authUser = getAuthUser(req);
  const { userId, squadName, squadLogoBase64, leaderName, leaderTelegram, leaderPhone, players, bankKey, txnId, slipBase64, agreedRules } = req.body || {};
  if (!agreedRules) return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲစည်းကမ်းချက်များကို သဘောတူရပါမည်။' });
  if (!squadName || !squadLogoBase64 || !leaderTelegram || !leaderPhone) {
    return res.status(400).json({ ok: false, error: 'Squad နာမည်၊ Logo၊ Leader Telegram နှင့် ဖုန်းနံပါတ် ပြည့်စုံစွာ ထည့်ပါ။' });
  }
  const pList = Array.isArray(players) ? players : [];
  if (!pList.length) return res.status(400).json({ ok: false, error: 'ကစားသမားအချက်အလက်နှင့် ဓာတ်ပုံ ထည့်ပါ။' });

  const savedPlayers = [];
  for (let i = 0; i < pList.length; i++) {
    if (!pList[i].ign || !pList[i].photoBase64) return res.status(400).json({ ok: false, error: `ကစားသမား #${i + 1} IGN နှင့် ဓာတ်ပုံ ထည့်ပါ။` });
    savedPlayers.push({ ign: String(pList[i].ign).trim(), gameId: String(pList[i].gameId || '').trim(), photoUrl: saveBase64Image(pList[i].photoBase64, `pl-${i + 1}`) });
  }

  let slipUrl = null, bankName = 'အခမဲ့';
  const entryFee = Number(t.entryFeeMmk || 0);
  if (entryFee > 0) {
    const bank = db.banks.find((b) => b.key === bankKey);
    if (!bank || !txnId || !slipBase64) return res.status(400).json({ ok: false, error: 'ဝင်ကြေးငွေလွှဲဘဏ်၊ Transaction ID နှင့် ပြေစာဓာတ်ပုံ ထည့်ပါ။' });
    bankName = bank.name;
    slipUrl = saveBase64Image(slipBase64, 'trn-slip');
  }

  const reg = {
    id: `REG-${Date.now().toString().slice(-6)}`,
    tournamentId: t.id, tournamentTitle: t.title, game: t.game,
    userId: authUser?.userId || userId || 'GUEST',
    squadName: String(squadName).trim(),
    squadLogoUrl: saveBase64Image(squadLogoBase64, 'sq-logo'),
    leaderName: String(leaderName || squadName).trim(),
    leaderTelegram: String(leaderTelegram).trim().startsWith('@') ? String(leaderTelegram).trim() : `@${String(leaderTelegram).trim()}`,
    leaderPhone: String(leaderPhone).trim(),
    players: savedPlayers, entryFeeMmk: entryFee, bankName,
    txnId: String(txnId || '').trim().toUpperCase(), slipUrl,
    status: 'PENDING_REVIEW',
    matchup: null, // { opponent, scheduleTime, roomNote }
    note: 'စာရင်းသွင်းမှု လက်ခံရရှိပါပြီ။ အတည်ပြုချက် စောင့်ဆိုင်းနေပါသည်။',
    createdAt: new Date().toISOString(),
  };
  db.registrations.unshift(reg);
  addLog('INFO', `ပြိုင်ပွဲစာရင်းအသစ်: ${reg.squadName} (${reg.leaderTelegram})`);
  saveDB(db);
  io.emit('admin:new-registration', reg);
  notifyAdminsPush({ title: `ပြိုင်ပွဲစာရင်းအသစ်: ${reg.squadName}`, body: `${t.title} • ${reg.leaderTelegram} (${reg.leaderPhone})` });
  res.json({ ok: true, registration: reg });
});

app.get('/api/tournaments/my-registrations', requireAuth, (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId;
  res.json({ ok: true, registrations: uid ? db.registrations.filter((r) => r.userId === uid).slice(0, 20) : [] });
});

// Live Arena
app.get('/api/live/state', (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId || '';
  computeReactionSummary(db.regularLive);
  computeReactionSummary(db.liveMatch);
  const safeReg = {
    ...db.regularLive,
    title: stripRawUrls(db.regularLive.title, 'TIVO Live'),
    description: stripRawUrls(db.regularLive.description, ''),
    myReaction: uid ? (db.regularLive.userReactions?.[uid] || null) : null,
  };
  delete safeReg.userReactions;
  const safeMatch = {
    ...db.liveMatch,
    matchTitle: stripRawUrls(db.liveMatch.matchTitle, db.liveMatch.game || 'TIVO Tournament Live'),
    myReaction: uid ? (db.liveMatch.userReactions?.[uid] || null) : null,
  };
  delete safeMatch.multistream;
  delete safeMatch.userReactions;
  res.json({
    ok: true,
    regularLive: safeReg,
    regularComments: (db.regularComments || []).slice(-120),
    liveMatch: safeMatch,
    comments: db.comments.slice(-120),
    viewerCount: liveViewerSockets.size,
    ban: getActiveBan(uid),
  });
});

app.post('/api/live/report', (req, res) => {
  const { commentId, reportedUserId, reportedUserName, commentText, reason, reporterId } = req.body || {};
  const report = {
    id: `RPT-${Date.now().toString().slice(-6)}`, commentId, reportedUserId: reportedUserId || 'UNKNOWN',
    reportedUserName: reportedUserName || 'Viewer', commentText: commentText || '',
    reason: reason || 'စည်းကမ်းဖောက်ဖျက်မှု', reporterId: reporterId || 'GUEST', status: 'OPEN', createdAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  saveDB(db);
  io.emit('admin:new-report', report);
  res.json({ ok: true });
});

// Highlights (Starts empty — searchable!)
app.get('/api/highlights', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const list = q
    ? db.highlights.filter((h) => `${h.title} ${h.summary} ${h.game}`.toLowerCase().includes(q))
    : db.highlights;
  res.json({ ok: true, items: list });
});

// Messenger Support + Groq AI Bot
function getOrCreateSupportThread(userId, userName, userAvatar, lang) {
  let thread = db.supportThreads.find((t) => t.userId === userId);
  if (!thread) {
    thread = {
      id: `SUP-${Date.now().toString().slice(-6)}`,
      userId, userName: userName || userId, userAvatar: userAvatar || '/assets/images/tivo-logo.svg',
      lang: lang || 'my', aiEnabled: true, escalated: false, unreadByAdmin: 0,
      messages: [
        {
          id: `m-init-${Date.now()}`, sender: 'ai', senderName: 'TIVO အကူအညီ',
          text: 'မင်္ဂလာပါ! TIVO Gaming Shop အကူအညီစင်တာမှ ကြိုဆိုပါတယ်။ ဝယ်ယူမှု၊ ပြိုင်ပွဲနှင့် အခြားသိလိုသည်များကို မေးမြန်းနိုင်ပါသည်။',
          createdAt: new Date().toISOString(),
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    db.supportThreads.unshift(thread);
  }
  return thread;
}

app.get('/api/support/thread', requireAuth, (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId;
  if (!uid) return res.status(400).json({ ok: false });
  const thread = getOrCreateSupportThread(uid, authUser?.name || req.query.userName, authUser?.avatar, req.query.lang);
  saveDB(db);
  res.json({ ok: true, thread });
});

app.post('/api/support/message', requireAuth, async (req, res) => {
  const authUser = getAuthUser(req);
  const { userId, userName, userAvatar, text, imageBase64, lang } = req.body || {};
  const uid = authUser?.userId || userId;
  const cleanText = String(text || '').trim();
  if (!uid || (!cleanText && !imageBase64)) return res.status(400).json({ ok: false, error: 'စာသား သို့မဟုတ် ဓာတ်ပုံ ထည့်ပါ။' });

  const thread = getOrCreateSupportThread(uid, authUser?.name || userName, authUser?.avatar || userAvatar, lang);
  const userMsg = {
    id: `m-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    sender: 'user', senderName: thread.userName, text: cleanText,
    imageUrl: imageBase64 ? saveBase64Image(imageBase64, 'sup') : null,
    createdAt: new Date().toISOString(),
  };
  thread.messages.push(userMsg);
  thread.unreadByAdmin = (thread.unreadByAdmin || 0) + 1;
  thread.updatedAt = new Date().toISOString();
  db.supportThreads = [thread, ...db.supportThreads.filter((t) => t.id !== thread.id)];
  saveDB(db);

  io.emit(`support:thread:${thread.id}`, { thread });
  io.emit('admin:support-update', thread);

  // AI runs automatically unless escalated to Admin; stays with Admin until Admin resolves ("ပြီးဆုံးပါပြီ")
  if (thread.aiEnabled !== false && !thread.escalated) {
    const aiRes = await generateSupportReply({
      message: cleanText || '[Image]',
      history: thread.messages.slice(-12),
      lang: thread.lang || 'my',
      db,
      userOrders: db.orders.filter((o) => o.userId === uid),
      runtimeSettings: getEnvRuntime(),
    });
    if (aiRes.error) addLog('WARN', `Groq AI: ${aiRes.error}`);
    const aiMsg = {
      id: `m-ai-${Date.now()}`, sender: 'ai', senderName: 'TIVO AI အကူအညီ',
      engine: aiRes.engine, text: aiRes.reply, escalated: aiRes.escalated, createdAt: new Date().toISOString(),
    };
    thread.messages.push(aiMsg);
    if (aiRes.escalated) {
      thread.escalated = true;
      thread.aiEnabled = false;
      io.emit('admin:support-escalated', { threadId: thread.id, userName: thread.userName, preview: cleanText });
      notifyAdminsPush({ title: `အရေးကြီး အကူအညီတောင်းဆိုမှု — ${thread.userName}`, body: cleanText.slice(0, 120) });
    }
    saveDB(db);
    io.emit(`support:thread:${thread.id}`, { thread });
    io.emit('admin:support-update', thread);
  } else {
    notifyAdminsPush({ title: `ဝန်ဆောင်မှုစာအသစ် — ${thread.userName}`, body: cleanText.slice(0, 120) });
  }
  res.json({ ok: true, thread });
});

// ---------------------------------------------------------
// ADMIN APIs (100% Separated — Keys/PIN ONLY in Render Env)
// ---------------------------------------------------------
app.post('/api/admin/login', (req, res) => {
  const { pin, remoteToken } = req.body || {};
  if (String(pin) === String(ADMIN_PIN)) return res.json({ ok: true, mode: 'full' });
  if (remoteToken && String(remoteToken).toUpperCase() === String(db.remotePairToken).toUpperCase()) return res.json({ ok: true, mode: 'remote' });
  res.status(401).json({ ok: false, error: 'Admin စကားဝှက် (PIN) မှားယွင်းနေပါသည်။' });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  const env = getEnvRuntime();
  const delivered = db.orders.filter((o) => o.status === 'DELIVERED');
  const pending = db.orders.filter((o) => o.status === 'PENDING_VERIFICATION');
  res.json({
    ok: true,
    envStatus: {
      groqReady: Boolean(env.groqApiKey),
      googleReady: Boolean(env.googleClientId),
      supplierLive: env.supplierMode === 'live_api' && Boolean(env.supplierApiKey),
      stripeReady: Boolean(env.stripeSecretKey),
    },
    remotePairToken: db.remotePairToken,
    socialLinks: db.socialLinks,
    exchangeRates: db.exchangeRates,
    finance: {
      totalRevenueMmk: delivered.reduce((s, o) => s + Number(o.priceMmk || 0), 0),
      pendingMmk: pending.reduce((s, o) => s + Number(o.priceMmk || 0), 0),
      pushUsers: db.pushSubscriptions.filter((s) => s.role === 'user').length,
      pushAdmins: db.pushSubscriptions.filter((s) => s.role === 'admin').length,
      totalUsers: db.users.length,
    },
    games: db.games, orders: db.orders, deposits: db.deposits || [], banks: db.banks,
    regularLive: db.regularLive, liveMatch: db.liveMatch, relayStatus: multistreamRelay.getRelayStatus(),
    tournaments: db.tournaments, registrations: db.registrations,
    supportThreads: db.supportThreads, regularComments: (db.regularComments || []).slice(-120), comments: db.comments.slice(-120),
    reports: db.reports, bans: db.bans, highlights: db.highlights,
    users: db.users.map(sanitizeUser), systemLogs: db.systemLogs.slice(0, 100),
    viewerCount: liveViewerSockets.size,
  });
});

app.post('/api/admin/orders/:id/approve', requireAdmin, async (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ ok: false });
  try {
    const dlv = await deliverTopUpOrder(order, getEnvRuntime());
    order.status = 'DELIVERED';
    order.supplierRef = dlv.supplierRef;
    order.statusNote = `ငွေလွှဲအတည်ပြုပြီး ဂိမ်းထဲပို့ဆောင်ပြီးပါပြီ (${dlv.supplierRef})`;
    order.updatedAt = new Date().toISOString();
    saveDB(db);
    io.emit('order:updated', order);
    pushToUserInbox(order.userId, { title: `အော်ဒါ ${order.id} အောင်မြင်ပါပြီ`, body: `${order.gameName} ${order.packageTitle} (ID: ${order.gameId}) ပို့ဆောင်ပြီးပါပြီ။`, url: '/', type: 'order' });
    notifyUsersPush({ eventType: 'order_delivered', prefKey: 'orders', targetUserId: order.userId, ctx: { orderId: order.id, gameName: order.gameName, packageTitle: order.packageTitle, gameId: order.gameId }, url: '/' });
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/admin/orders/:id/reject', requireAdmin, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ ok: false });
  order.status = 'REJECTED';
  order.statusNote = req.body.reason || 'ငွေလွှဲအစစ်အမှန် မဝင်ရောက်ပါ။';
  order.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit('order:updated', order);
  notifyUsersPush({ eventType: 'order_rejected', prefKey: 'orders', targetUserId: order.userId, ctx: { orderId: order.id, reason: order.statusNote }, url: '/' });
  res.json({ ok: true, order });
});

app.post('/api/admin/pricing/package', requireAdmin, (req, res) => {
  const { gameKey, id, title, amount, priceMmk, discountPct, supplierSku } = req.body || {};
  const game = db.games.find((g) => g.key === gameKey);
  if (!game) return res.status(400).json({ ok: false });
  const cleanDisc = Math.min(80, Math.max(0, Number(discountPct) || 0));
  let pkg = id ? game.packages.find((p) => p.id === id) : null;
  if (pkg) {
    if (priceMmk !== undefined) pkg.priceMmk = Math.max(0, Number(priceMmk) || 0);
    pkg.discountPct = cleanDisc;
    pkg.badge = cleanDisc > 0 ? `-${cleanDisc}% OFF` : (pkg.badge?.includes('% OFF') ? '' : pkg.badge);
    if (cleanDisc > 0) pkg.badgeTone = 'red';
    if (supplierSku !== undefined) pkg.supplierSku = String(supplierSku).trim();
  } else {
    game.packages.push({
      id: `${gameKey}-${Date.now().toString().slice(-5)}`,
      supplierSku: String(supplierSku || `${gameKey}_custom`).trim(),
      title: String(title || 'New Pack').trim(), amount: String(amount || '').trim(),
      bonus: 'Instant', priceMmk: Math.max(0, Number(priceMmk) || 0),
      discountPct: cleanDisc, badge: cleanDisc > 0 ? `-${cleanDisc}% OFF` : '', badgeTone: 'red', icon: game.heroIcon,
    });
  }
  saveDB(db);
  res.json({ ok: true });
});

app.post('/api/admin/pricing/game-discount', requireAdmin, (req, res) => {
  const game = db.games.find((g) => g.key === req.body.gameKey);
  if (!game) return res.status(400).json({ ok: false });
  const disc = Math.min(80, Math.max(0, Number(req.body.discountPct) || 0));
  game.packages.forEach((p) => { p.discountPct = disc; p.badge = disc > 0 ? `-${disc}% OFF` : ''; p.badgeTone = 'red'; });
  saveDB(db);
  res.json({ ok: true });
});

app.delete('/api/admin/pricing/package/:gameKey/:pkgId', requireAdmin, (req, res) => {
  const game = db.games.find((g) => g.key === req.params.gameKey);
  if (game) { game.packages = game.packages.filter((p) => p.id !== req.params.pkgId); saveDB(db); }
  res.json({ ok: true });
});

app.post('/api/admin/exchange-rates', requireAdmin, (req, res) => {
  const thb = Number(req.body?.thbToMmk);
  const usd = Number(req.body?.usdToMmk);
  if (thb > 0) db.exchangeRates.thbToMmk = thb;
  if (usd > 0) db.exchangeRates.usdToMmk = usd;
  saveDB(db);
  res.json({ ok: true, exchangeRates: db.exchangeRates });
});

app.get('/api/admin/test-groq', requireAdmin, async (req, res) => {
  const result = await testGroqConnection(getEnvRuntime());
  res.json(result);
});


app.post('/api/admin/banks/qr', requireAdmin, (req, res) => {
  const { bankKey, qrBase64 } = req.body || {};
  const b = db.banks.find((x) => x.key === bankKey);
  if (!b || !qrBase64) return res.status(400).json({ ok: false, error: 'QR ဓာတ်ပုံ ရွေးချယ်ပါ။' });
  const saved = saveBase64Image(qrBase64, `qr-${bankKey}`);
  if (!saved) return res.status(400).json({ ok: false, error: 'ဓာတ်ပုံဖိုင် မမှန်ကန်ပါ။' });
  b.qrUrl = saved;
  saveDB(db);
  res.json({ ok: true, qrUrl: saved });
});

app.post('/api/admin/game-event', requireAdmin, (req, res) => {
  const { gameKey, eventTag, eventTitle, eventSubtitle, eventPosterBase64 } = req.body || {};
  const g = db.games.find((x) => x.key === gameKey);
  if (!g) return res.status(404).json({ ok: false, error: 'Game not found' });
  if (eventTag !== undefined) g.eventTag = String(eventTag).trim();
  if (eventTitle !== undefined) g.eventTitle = String(eventTitle).trim();
  if (eventSubtitle !== undefined) g.eventSubtitle = String(eventSubtitle).trim();
  if (eventPosterBase64) {
    const saved = saveBase64Image(eventPosterBase64, `evt-${gameKey}`);
    if (saved) g.eventPosterUrl = saved;
  }
  saveDB(db);
  io.emit('events:updated');
  res.json({ ok: true, game: g });
});

app.post('/api/admin/banks', requireAdmin, (req, res) => {
  if (Array.isArray(req.body.banks)) { db.banks = req.body.banks; saveDB(db); }
  res.json({ ok: true });
});

app.post('/api/admin/social-links', requireAdmin, (req, res) => {
  const s = req.body || {};
  db.socialLinks = {
    telegram: String(s.telegram || '').trim(),
    facebook: String(s.facebook || '').trim(),
    tiktok: String(s.tiktok || '').trim(),
    viber: String(s.viber || '').trim(),
  };
  saveDB(db);
  res.json({ ok: true, socialLinks: db.socialLinks });
});

app.post('/api/admin/regen-pair', requireAdmin, (req, res) => {
  db.remotePairToken = crypto.randomBytes(6).toString('hex').toUpperCase();
  saveDB(db);
  res.json({ ok: true, remotePairToken: db.remotePairToken });
});


// SEPARATED REGULAR LIVE API (YouTube / Facebook / TikTok ONLY — No Tournament Scoreboard)
app.post('/api/admin/regular-live', requireAdmin, (req, res) => {
  const b = req.body || {};
  const rl = db.regularLive;
  const wasLive = rl.isLive;
  if (typeof b.isLive === 'boolean') rl.isLive = b.isLive;
  if (b.title !== undefined) rl.title = stripRawUrls(b.title, '');
  if (b.description !== undefined) rl.description = stripRawUrls(b.description, '');
  if (b.activePlatform !== undefined) rl.activePlatform = String(b.activePlatform).trim();
  if (b.youtubeUrl !== undefined) rl.youtubeUrl = String(b.youtubeUrl).trim();
  if (b.facebookUrl !== undefined) rl.facebookUrl = String(b.facebookUrl).trim();
  if (b.tiktokUrl !== undefined) rl.tiktokUrl = String(b.tiktokUrl).trim();
  rl.updatedAt = new Date().toISOString();
  saveDB(db);
  computeReactionSummary(rl);
  const safeRl = { ...rl, title: stripRawUrls(rl.title, 'TIVO Live'), description: stripRawUrls(rl.description, '') };
  delete safeRl.userReactions;
  io.emit('regular-live:updated', safeRl);
  if (!wasLive && rl.isLive) {
    pushToUserInbox(null, { title: `တိုက်ရိုက် LIVE စတင်နေပါပြီ`, body: rl.title || 'TIVO Gaming Shop Live ဝင်ကြည့်နိုင်ပါပြီ။', url: '/live.html', type: 'live' });
    notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: 'TIVO Live', matchTitle: rl.title || 'Live Stream', teamA: 'TIVO', teamB: 'Live' }, url: '/live.html' });
  }
  res.json({ ok: true, regularLive: rl });
});

// DETAILED USER INSPECTOR (Profile, Avatar, Gmail, Dates, Saved IDs, Wallet, Orders, Deposits, Squads)
app.get('/api/admin/users/:userId/detail', requireAdmin, (req, res) => {
  const u = db.users.find((x) => x.userId === req.params.userId);
  if (!u) return res.status(404).json({ ok: false, error: 'အသုံးပြုသူ မတွေ့ပါ။' });
  const orders = (db.orders || []).filter((o) => o.userId === u.userId).slice(0, 30);
  const deposits = (db.deposits || []).filter((d) => d.userId === u.userId).slice(0, 30);
  const registrations = (db.registrations || []).filter((r) => r.userId === u.userId).slice(0, 20);
  const photos = [];
  if (u.avatar && !u.avatar.endsWith('tivo-logo.svg')) photos.push({ label: 'Profile Avatar', url: u.avatar });
  orders.forEach((o) => { if (o.slipUrl) photos.push({ label: `Order Slip (${o.id})`, url: o.slipUrl }); });
  deposits.forEach((d) => { if (d.slipUrl) photos.push({ label: `Deposit Slip (${d.id})`, url: d.slipUrl }); });
  registrations.forEach((r) => {
    if (r.squadLogoUrl) photos.push({ label: `Squad Logo (${r.squadName})`, url: r.squadLogoUrl });
    (r.players || []).forEach((p) => { if (p.photoUrl) photos.push({ label: `Player ${p.ign}`, url: p.photoUrl }); });
  });
  res.json({
    ok: true,
    user: sanitizeUser(u),
    orders,
    deposits,
    registrations,
    photos,
  });
});

app.post('/api/admin/live', requireAdmin, (req, res) => {
  const b = req.body || {};
  const lm = db.liveMatch;
  const wasLive = lm.isLive;
  if (typeof b.isLive === 'boolean') lm.isLive = b.isLive;
  if (b.game !== undefined) lm.game = String(b.game);
  if (b.matchTitle !== undefined) lm.matchTitle = stripRawUrls(b.matchTitle, '');
  if (b.formatLabel !== undefined) lm.formatLabel = String(b.formatLabel);
  if (b.streamUrl !== undefined) lm.streamUrl = String(b.streamUrl).trim();
  if (b.streamType !== undefined) lm.streamType = String(b.streamType).trim();
  if (b.streamSources && typeof b.streamSources === 'object') {
    lm.streamSources = { ...(lm.streamSources || {}), ...b.streamSources };
    if (!lm.streamUrl) {
      lm.streamUrl = lm.streamSources.youtube || lm.streamSources.facebook || lm.streamSources.tiktok || lm.streamSources.hls || '';
    }
  }
  if (b.teamAName !== undefined) lm.teamA.name = String(b.teamAName);
  if (b.teamBName !== undefined) lm.teamB.name = String(b.teamBName);
  if (b.teamAScore !== undefined) lm.teamA.score = Math.max(0, Number(b.teamAScore) || 0);
  if (b.teamBScore !== undefined) lm.teamB.score = Math.max(0, Number(b.teamBScore) || 0);
  if (b.teamALogoBase64) { const p = saveBase64Image(b.teamALogoBase64, 'teamA'); if (p) lm.teamA.logo = p; }
  if (b.teamBLogoBase64) { const p = saveBase64Image(b.teamBLogoBase64, 'teamB'); if (p) lm.teamB.logo = p; }
  if (b.adBanner) lm.adBanner = { ...lm.adBanner, ...b.adBanner };
  lm.updatedAt = new Date().toISOString();
  saveDB(db);
  const safe = { ...lm }; delete safe.multistream;
  io.emit('live:match-updated', safe);
  if (!wasLive && lm.isLive) {
    notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: lm.game, matchTitle: lm.matchTitle || 'Live Match', teamA: lm.teamA.name || 'Team A', teamB: lm.teamB.name || 'Team B' }, url: '/live.html' });
  }
  res.json({ ok: true, liveMatch: lm });
});

app.post('/api/admin/multistream/start', requireAdmin, (req, res) => {
  if (req.body.multistream) { db.liveMatch.multistream = { ...db.liveMatch.multistream, ...req.body.multistream }; saveDB(db); }
  res.json(multistreamRelay.startMultiPlatformRelay(req.body.sourceUrl || db.liveMatch.streamUrl, db.liveMatch.multistream));
});
app.post('/api/admin/multistream/stop', requireAdmin, (req, res) => { multistreamRelay.stopAllRelays(); res.json({ ok: true }); });

// Multi-Photo Tournament Publisher
app.post('/api/admin/tournaments', requireAdmin, (req, res) => {
  const { title, game, format, prizePool, entryFeeMmk, scheduleText, description, detailLinkLabel, detailContent, videoUrls, posterUrls, postersBase64 } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲခေါင်းစဉ် ထည့်ပါ။' });
  const posters = Array.isArray(posterUrls) ? posterUrls.filter(Boolean) : [];
  const videos = Array.isArray(videoUrls) ? videoUrls.filter(Boolean) : [];
  for (const b64 of Array.isArray(postersBase64) ? postersBase64 : []) {
    const media = saveBase64Media(b64, 'trn-media');
    if (media) {
      if (media.kind === 'video') videos.push(media.url);
      else posters.push(media.url);
    }
  }
  const trn = {
    id: `TRN-${Date.now().toString().slice(-5)}`,
    title: String(title).trim(), game: String(game || 'Mobile Legends: Bang Bang'),
    format: String(format || '5v5'), prizePool: String(prizePool || ''),
    entryFeeMmk: Math.max(0, Number(entryFeeMmk) || 0),
    scheduleText: String(scheduleText || ''), description: String(description || ''),
    detailLinkLabel: String(detailLinkLabel || 'ပြိုင်ပွဲအသေးစိတ်နှင့် စည်းကမ်းကြည့်ရန် ဒီမှာနှိပ်ပါ').trim(),
    detailContent: String(detailContent || '').trim(),
    posters, videos, active: true, createdAt: new Date().toISOString(),
  };
  db.tournaments.unshift(trn);
  saveDB(db);
  io.emit('tournaments:updated');
  pushToUserInbox(null, { title: `ပြိုင်ပွဲအသစ် — ${trn.title}`, body: `${trn.game} • ဆုကြေး ${trn.prizePool} • အခုပဲ စာရင်းသွင်းနိုင်ပါပြီ`, url: '/tournaments.html', type: 'tournament' });
  notifyUsersPush({ eventType: 'tournament_announced', prefKey: 'tournaments', ctx: { title: trn.title, game: trn.game, prize: trn.prizePool }, url: '/tournaments.html' });
  res.json({ ok: true, tournament: trn });
});

app.post('/api/admin/tournaments/:id/toggle', requireAdmin, (req, res) => {
  const t = db.tournaments.find((x) => x.id === req.params.id);
  if (t) { t.active = !t.active; saveDB(db); io.emit('tournaments:updated'); }
  res.json({ ok: true });
});
app.delete('/api/admin/tournaments/:id', requireAdmin, (req, res) => {
  db.tournaments = db.tournaments.filter((x) => x.id !== req.params.id);
  saveDB(db); io.emit('tournaments:updated'); res.json({ ok: true });
});

app.post('/api/admin/registrations/:id/status', requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ ok: false });
  reg.status = req.body.status === 'APPROVED' ? 'APPROVED' : 'REJECTED';
  reg.note = req.body.note || (reg.status === 'APPROVED' ? 'ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီးပါပြီ။' : 'စာရင်းသွင်းမှု ပယ်ချခံရပါသည်။');
  saveDB(db);
  io.emit('tournaments:updated');
  notifyUsersPush({ eventType: 'support_reply', prefKey: 'tournaments', targetUserId: reg.userId, ctx: { preview: `${reg.squadName}: ${reg.note}` }, url: '/tournaments.html' });
  res.json({ ok: true });
});

// Set Matchup Schedule + Send Targeted Notification to specific Squad!
app.post('/api/admin/registrations/:id/matchup', requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ ok: false });
  const { opponent, matchTime, message } = req.body || {};
  reg.matchup = { opponent: String(opponent || ''), matchTime: String(matchTime || ''), message: String(message || ''), updatedAt: new Date().toISOString() };
  reg.status = 'APPROVED';
  reg.note = `ပြိုင်ဘက်: ${reg.matchup.opponent} • အချိန်: ${reg.matchup.matchTime} ${reg.matchup.message ? `— ${reg.matchup.message}` : ''}`;
  saveDB(db);
  io.emit('tournaments:updated');
  notifyUsersPush({
    eventType: 'support_reply', prefKey: 'tournaments', targetUserId: reg.userId,
    ctx: { preview: `ပွဲစဉ်အချိန်: ${reg.squadName} vs ${reg.matchup.opponent} (${reg.matchup.matchTime})` },
    url: '/tournaments.html',
  });
  res.json({ ok: true, registration: reg });
});

app.post('/api/admin/registrations/:id/send-to-live', requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ ok: false });
  const side = req.body.side === 'B' ? 'teamB' : 'teamA';
  db.liveMatch[side].name = reg.squadName;
  if (reg.squadLogoUrl) db.liveMatch[side].logo = reg.squadLogoUrl;
  db.liveMatch.game = reg.game;
  db.liveMatch.matchTitle = reg.tournamentTitle;
  saveDB(db);
  const safe = { ...db.liveMatch }; delete safe.multistream;
  io.emit('live:match-updated', safe);
  res.json({ ok: true });
});

// Send Targeted Direct Notification to a specific User ID (or Broadcast to ALL Users)
app.post('/api/admin/notify-user', requireAdmin, async (req, res) => {
  const { targetUserId, title, body, url } = req.body || {};
  if (!body) return res.status(400).json({ ok: false, error: 'သတိပေးစာသား ရေးပါ။' });
  const cleanTarget = targetUserId ? String(targetUserId).trim() : null;
  const cleanTitle = String(title || 'TIVO Gaming Shop').trim();
  const inboxDelivered = pushToUserInbox(cleanTarget, { title: cleanTitle, body: String(body).trim(), url: url || '/', type: 'admin' });
  const pushSent = await notifyUsersPush({
    eventType: 'support_reply',
    prefKey: 'enabled',
    targetUserId: cleanTarget,
    ctx: { preview: `${cleanTitle}: ${body}` },
    url: url || '/',
  });
  res.json({ ok: true, inboxDelivered, pushSent });
});

// Admin Support Reply
const RESOLVE_REGEX = /(ပြီးဆုံးပါပြီ|ပြီးပါပြီ|ပြီးစီးပါပြီ|resolved|completed|case closed)/i;

app.post('/api/admin/support/:threadId/reply', requireAdmin, (req, res) => {
  const thread = db.supportThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ ok: false });
  const cleanText = String(req.body.text || '').trim();
  if (!cleanText) return res.status(400).json({ ok: false });
  const shouldResolve = Boolean(req.body.resolve) || RESOLVE_REGEX.test(cleanText);
  thread.messages.push({ id: `m-adm-${Date.now()}`, sender: 'admin', senderName: 'TIVO Support Team', text: cleanText, createdAt: new Date().toISOString() });
  thread.unreadByAdmin = 0;
  if (shouldResolve) {
    thread.escalated = false;
    thread.aiEnabled = true;
    thread.messages.push({
      id: `m-sys-${Date.now() + 1}`,
      sender: 'ai',
      senderName: 'TIVO AI အကူအညီ',
      text: '✓ ဝန်ဆောင်မှုကိစ္စ ပြီးဆုံးပါပြီ။ နောက်ထပ် သိလိုသည်များရှိပါက TIVO AI ထံ အချိန်မရွေး ဆက်လက်မေးမြန်းနိုင်ပါသည်။',
      createdAt: new Date().toISOString(),
    });
  } else {
    thread.escalated = true;
    thread.aiEnabled = false;
  }
  thread.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit(`support:thread:${thread.id}`, { thread });
  io.emit('admin:support-update', thread);
  pushToUserInbox(thread.userId, { title: 'TIVO ဝန်ဆောင်မှုအဖွဲ့မှ အကြောင်းပြန်ထားပါသည်', body: cleanText.slice(0, 140), url: '/support.html', type: 'support' });
  notifyUsersPush({ eventType: 'support_reply', prefKey: 'enabled', targetUserId: thread.userId, ctx: { preview: cleanText.slice(0, 110) }, url: '/support.html' });
  res.json({ ok: true, resolved: shouldResolve, thread });
});

app.post('/api/admin/support/:threadId/resolve', requireAdmin, (req, res) => {
  const thread = db.supportThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ ok: false });
  thread.escalated = false;
  thread.aiEnabled = true;
  thread.unreadByAdmin = 0;
  thread.messages.push({
    id: `m-sys-${Date.now()}`,
    sender: 'ai',
    senderName: 'TIVO AI အကူအညီ',
    text: '✓ ဝန်ဆောင်မှုအဖွဲ့မှ ကိစ္စပြီးဆုံးကြောင်း အတည်ပြုလိုက်ပါပြီ။ TIVO AI အကူအညီ ပြန်လည်အသင့်ဖြစ်နေပါပြီ။',
    createdAt: new Date().toISOString(),
  });
  thread.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit(`support:thread:${thread.id}`, { thread });
  io.emit('admin:support-update', thread);
  res.json({ ok: true, thread });
});

app.post('/api/admin/support/:threadId/config', requireAdmin, (req, res) => {
  const thread = db.supportThreads.find((t) => t.id === req.params.threadId);
  if (thread) {
    if (typeof req.body.aiEnabled === 'boolean') thread.aiEnabled = req.body.aiEnabled;
    if (req.body.clearEscalation) thread.escalated = false;
    thread.unreadByAdmin = 0;
    saveDB(db);
    io.emit('admin:support-update', thread);
  }
  res.json({ ok: true });
});

// Moderation, Highlights, Assets

// ADMIN DIRECT LIVE COMMENT REPLY (Posts with Verified TIVO Official Badge!)
app.post('/api/admin/live/comment', requireAdmin, (req, res) => {
  const { channel = 'regular', text, replyTo = '' } = req.body || {};
  const clean = String(text || '').trim().slice(0, 320);
  if (!clean) return res.status(400).json({ ok: false, error: 'စာသား ရေးထည့်ပါ။' });
  const c = {
    id: `c-adm-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    channel: channel === 'tournament' ? 'tournament' : 'regular',
    userId: 'TIVO-OFFICIAL',
    userName: 'TIVO Official',
    avatar: '/assets/images/tivo-logo.svg',
    isAdmin: true,
    replyTo: String(replyTo || '').trim().slice(0, 40),
    text: clean,
    createdAt: new Date().toISOString(),
  };
  if (c.channel === 'regular') {
    db.regularComments = db.regularComments || [];
    db.regularComments.push(c);
    if (db.regularComments.length > 250) db.regularComments = db.regularComments.slice(-250);
  } else {
    db.comments.push(c);
    if (db.comments.length > 250) db.comments = db.comments.slice(-250);
  }
  saveDB(db);
  io.emit('live:new-comment', c);
  res.json({ ok: true, comment: c });
});

app.delete('/api/admin/live/comment/:channel/:commentId', requireAdmin, (req, res) => {
  const ch = req.params.channel === 'regular' ? 'regular' : 'tournament';
  const cid = req.params.commentId;
  if (ch === 'regular') {
    db.regularComments = (db.regularComments || []).filter((c) => c.id !== cid);
    saveDB(db);
    io.emit('live:comments-sync', { channel: 'regular', list: db.regularComments.slice(-120) });
  } else {
    db.comments = db.comments.filter((c) => c.id !== cid);
    saveDB(db);
    io.emit('live:comments-sync', { channel: 'tournament', list: db.comments.slice(-120) });
  }
  res.json({ ok: true });
});

app.post('/api/admin/reports/:id/resolve', requireAdmin, (req, res) => {
  const rpt = (db.reports || []).find((r) => r.id === req.params.id);
  if (rpt) { rpt.status = 'RESOLVED'; saveDB(db); }
  res.json({ ok: true });
});

app.post('/api/admin/ban', requireAdmin, (req, res) => {
  const { userId, userName, hours, permanent, reason } = req.body || {};
  db.bans = db.bans.filter((b) => b.userId !== userId);
  const ban = { userId, userName: userName || userId, permanent: Boolean(permanent), hours: permanent ? null : Number(hours) || 22, expiresAt: permanent ? null : new Date(Date.now() + (Number(hours) || 22) * 3600000).toISOString(), reason: reason || 'စည်းကမ်းဖောက်ဖျက်မှု', createdAt: new Date().toISOString() };
  db.bans.unshift(ban);
  db.comments = db.comments.filter((c) => c.userId !== userId);
  db.regularComments = (db.regularComments || []).filter((c) => c.userId !== userId);
  saveDB(db);
  io.emit('live:user-banned', ban);
  io.emit('live:comments-sync', { channel: 'tournament', list: db.comments.slice(-120) });
  io.emit('live:comments-sync', { channel: 'regular', list: db.regularComments.slice(-120) });
  res.json({ ok: true });
});
app.post('/api/admin/unban', requireAdmin, (req, res) => {
  db.bans = db.bans.filter((b) => b.userId !== req.body.userId);
  saveDB(db); io.emit('live:user-unbanned', { userId: req.body.userId }); res.json({ ok: true });
});

app.post('/api/admin/highlights', requireAdmin, (req, res) => {
  const { type, game, title, summary, videoUrl, uploadedVideoUrl, thumbnailBase64, thumbnailUrl } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ခေါင်းစဉ်ထည့်ပါ။' });
  const thumb = thumbnailUrl || (thumbnailBase64 ? saveBase64Image(thumbnailBase64, 'hl') : '/assets/images/tivo-logo.svg');
  const finalVideo = String(uploadedVideoUrl || videoUrl || '').trim();
  const item = {
    id: `hl-${Date.now()}`,
    type: type === 'news' ? 'news' : 'highlight',
    game: game || 'MLBB',
    title: String(title).trim(),
    summary: String(summary || '').trim(),
    videoUrl: finalVideo,
    isUploadedFile: Boolean(uploadedVideoUrl),
    thumbnail: thumb,
    likes: 0,
    createdAt: new Date().toISOString(),
  };
  db.highlights.unshift(item);
  saveDB(db);
  io.emit('highlights:updated', item);
  res.json({ ok: true, item });
});
app.delete('/api/admin/highlights/:id', requireAdmin, (req, res) => {
  db.highlights = db.highlights.filter((h) => h.id !== req.params.id);
  saveDB(db); res.json({ ok: true });
});

app.get('/api/admin/assets', requireAdmin, (req, res) => {
  const manifest = loadManifest();
  const items = [...OFFICIAL_APPS, ...OFFICIAL_CURRENCIES].map((d) => manifest.items[d.key] || { key: d.key, file: d.file, urlPath: `/assets/images/${d.file}`, label: d.label, status: 'fallback', source: 'Local' });
  res.json({ ok: true, version: manifest.version || Date.now(), items });
});
app.post('/api/admin/assets/sync', requireAdmin, async (req, res) => {
  const r = await syncAllOfficialAssets({ force: Boolean(req.body?.force), silent: false });
  res.json({ ok: true, ...r });
});
app.post('/api/admin/assets/override', requireAdmin, async (req, res) => {
  const { key, imageBase64, imageUrl } = req.body || {};
  const def = [...OFFICIAL_APPS, ...OFFICIAL_CURRENCIES].find((d) => d.key === key);
  if (!def) return res.status(400).json({ ok: false });
  const dest = path.join(__dirname, 'public', 'assets', 'images', def.file);
  if (imageBase64?.startsWith('data:image/')) {
    const m = imageBase64.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (m) fs.writeFileSync(dest, Buffer.from(m[1], 'base64'));
  } else if (imageUrl) {
    if (!(await downloadImageToFile(imageUrl.trim(), dest))) return res.status(400).json({ ok: false, error: 'URL ပုံဒေါင်း၍မရပါ။' });
  }
  const manifest = loadManifest();
  manifest.items[def.key] = { key: def.key, file: def.file, urlPath: `/assets/images/${def.file}`, label: def.label, status: 'custom', source: 'Admin Custom', updatedAt: new Date().toISOString() };
  manifest.version = Date.now();
  saveManifest(manifest);
  res.json({ ok: true });
});

// Socket.IO
const liveViewerSockets = new Set();
let activeRecordLiveStream = null; // { mimeType, initChunk, startedAt, fileStream, fileUrl }

io.on('connection', (socket) => {
  socket.on('live:join', () => {
    liveViewerSockets.add(socket.id);
    io.emit('live:viewers', liveViewerSockets.size);
    if (activeRecordLiveStream && activeRecordLiveStream.initChunk) {
      socket.emit('live:record-started', { mimeType: activeRecordLiveStream.mimeType, initChunk: activeRecordLiveStream.initChunk });
    }
  });

  // Facebook-Authentic 1-Per-User Toggleable 6-Reaction Engine
  socket.on('live:react', ({ channel = 'tournament', userId = '', reaction = 'like', mode = 'pick' } = {}, ack) => {
    const uid = String(userId || `SOCK-${socket.id}`).trim();
    const target = channel === 'regular' ? db.regularLive : db.liveMatch;
    target.userReactions = target.userReactions && typeof target.userReactions === 'object' ? target.userReactions : {};
    const prev = target.userReactions[uid] || null;
    let next = null;
    if (mode === 'toggle') {
      // Clicking Like toggles off if already reacted with anything, otherwise sets 'like'
      next = prev ? null : 'like';
    } else {
      const validR = VALID_REACTIONS.includes(reaction) ? reaction : 'like';
      next = prev === validR ? null : validR;
    }
    if (next) target.userReactions[uid] = next;
    else delete target.userReactions[uid];
    const summary = computeReactionSummary(target);
    saveDB(db);
    io.emit('live:reactions-updated', { channel, likes: summary.likes, reactions: summary.reactions, actorId: uid, actorReaction: next });
    ack && ack({ ok: true, myReaction: next, likes: summary.likes, reactions: summary.reactions });
  });

  socket.on('live:like', () => {
    db.liveMatch.likes = (db.liveMatch.likes || 0) + 1;
    saveDB(db);
    io.emit('live:likes-updated', db.liveMatch.likes);
  });

  socket.on('live:comment', (payload, ack) => {
    const { channel = 'tournament', userId, userName, avatar, text, replyTo = '' } = payload || {};
    const clean = String(text || '').trim().slice(0, 280);
    if (!clean) return ack && ack({ ok: false, error: 'မှတ်ချက်ရေးထည့်ပါ။' });
    const ban = getActiveBan(userId);
    if (ban) return ack && ack({ ok: false, error: ban.permanent ? 'အကောင့်အမြဲတမ်းပိတ်ထားပါသည်။' : `${ban.hours} နာရီ ယာယီပိတ်ထားပါသည်။`, ban });
    if (containsAbuse(clean)) return ack && ack({ ok: false, error: 'မသင့်လျော်သော စကားလုံးများ ပို့ခွင့်မပြုပါ။' });
    const c = {
      id: `c-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      channel,
      userId: userId || `GUEST-${socket.id.slice(0, 5)}`,
      userName: String(userName || 'Viewer').trim().slice(0, 30),
      avatar: avatar || '/assets/images/tivo-logo.svg',
      replyTo: String(replyTo || '').trim().slice(0, 40),
      isAdmin: false,
      text: clean,
      createdAt: new Date().toISOString(),
    };
    if (channel === 'regular') {
      db.regularComments = db.regularComments || [];
      db.regularComments.push(c);
      if (db.regularComments.length > 250) db.regularComments = db.regularComments.slice(-250);
    } else {
      db.comments.push(c);
      if (db.comments.length > 250) db.comments = db.comments.slice(-250);
    }
    saveDB(db);
    io.emit('live:new-comment', c);
    ack && ack({ ok: true, comment: c });
  });

  // REAL-TIME GAME RECORD-TO-LIVE BROADCAST (Admin records match screen/cam -> streams live to app/website!)
  socket.on('admin:record-live-start', ({ pin, remoteToken, mimeType } = {}, ack) => {
    const okAuth = String(pin) === String(ADMIN_PIN) || (remoteToken && String(remoteToken).toUpperCase() === String(db.remotePairToken).toUpperCase());
    if (!okAuth) return ack && ack({ ok: false, error: 'Unauthorized' });
    const fname = `match-rec-${Date.now()}.webm`;
    const fpath = path.join(UPLOAD_DIR, fname);
    activeRecordLiveStream = {
      socketId: socket.id,
      mimeType: mimeType || 'video/webm; codecs="vp8, opus"',
      initChunk: null,
      fileUrl: `/uploads/${fname}`,
      fileStream: fs.createWriteStream(fpath),
      startedAt: new Date().toISOString(),
    };
    db.liveMatch.isLive = true;
    db.liveMatch.recordLiveActive = true;
    db.liveMatch.updatedAt = new Date().toISOString();
    saveDB(db);
    const safe = { ...db.liveMatch }; delete safe.multistream;
    io.emit('live:match-updated', safe);
    io.emit('live:record-started', { mimeType: activeRecordLiveStream.mimeType });
    ack && ack({ ok: true, fileUrl: activeRecordLiveStream.fileUrl });
  });

  socket.on('admin:record-live-chunk', ({ chunk } = {}) => {
    if (!activeRecordLiveStream || activeRecordLiveStream.socketId !== socket.id || !chunk) return;
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    if (!activeRecordLiveStream.initChunk) activeRecordLiveStream.initChunk = buf;
    try { activeRecordLiveStream.fileStream?.write(buf); } catch (_) {}
    socket.broadcast.emit('live:record-chunk', { chunk: buf, mimeType: activeRecordLiveStream.mimeType });
  });

  socket.on('admin:record-live-stop', ({ saveAsHighlight, title } = {}, ack) => {
    if (!activeRecordLiveStream || activeRecordLiveStream.socketId !== socket.id) return ack && ack({ ok: true });
    const savedUrl = activeRecordLiveStream.fileUrl;
    try { activeRecordLiveStream.fileStream?.end(); } catch (_) {}
    activeRecordLiveStream = null;
    db.liveMatch.recordLiveActive = false;
    db.liveMatch.updatedAt = new Date().toISOString();
    if (saveAsHighlight && savedUrl) {
      db.highlights.unshift({
        id: `hl-${Date.now()}`, type: 'highlight', game: db.liveMatch.game || 'Esports',
        title: String(title || db.liveMatch.matchTitle || 'Match Live Replay').trim(),
        summary: `${db.liveMatch.teamA.name || 'Team A'} (${db.liveMatch.teamA.score}) vs ${db.liveMatch.teamB.name || 'Team B'} (${db.liveMatch.teamB.score})`,
        videoUrl: savedUrl, isUploadedFile: true, thumbnail: '/assets/images/tivo-logo.svg', likes: 0, createdAt: new Date().toISOString(),
      });
      io.emit('highlights:updated');
    }
    saveDB(db);
    const safe = { ...db.liveMatch }; delete safe.multistream;
    io.emit('live:match-updated', safe);
    io.emit('live:record-stopped', { savedUrl });
    ack && ack({ ok: true, savedUrl });
  });

  socket.on('disconnect', () => {
    if (liveViewerSockets.has(socket.id)) {
      liveViewerSockets.delete(socket.id);
      io.emit('live:viewers', liveViewerSockets.size);
    }
    if (activeRecordLiveStream && activeRecordLiveStream.socketId === socket.id) {
      try { activeRecordLiveStream.fileStream?.end(); } catch (_) {}
      activeRecordLiveStream = null;
      db.liveMatch.recordLiveActive = false;
      saveDB(db);
      const safe = { ...db.liveMatch }; delete safe.multistream;
      io.emit('live:match-updated', safe);
      io.emit('live:record-stopped', {});
    }
  });
});

app.get('/live', (req, res) => res.sendFile(path.join(__dirname, 'public', 'live.html')));
app.get('/tournaments', (req, res) => res.sendFile(path.join(__dirname, 'public', 'tournaments.html')));
app.get('/highlights', (req, res) => res.redirect('/live.html#highlights'));
app.get('/highlights.html', (req, res) => res.redirect('/live.html#highlights'));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/support', (req, res) => res.sendFile(path.join(__dirname, 'public', 'support.html')));
app.get('/auth', (req, res) => res.sendFile(path.join(__dirname, 'public', 'auth.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

server.listen(PORT, () => {
  console.log(`TIVO Gaming Shop v11.0 running on port ${PORT}`);
  const m = loadManifest();
  if (Object.values(m.items || {}).filter((x) => x.status === 'official' || x.status === 'custom').length < 7) {
    syncAllOfficialAssets({ force: false, silent: false }).catch(() => {});
  }
});
