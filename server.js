require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');
const { validateOrderSubmission } = require('./services/paymentVerifier');
const { deliverTopUpOrder } = require('./services/topupSupplier');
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

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DEFAULT_DB = {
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
      accentColor: '#3B82F6',
      currencyName: 'Diamonds',
      requiresServerId: true,
      idPlaceholder: '123456789',
      serverPlaceholder: '1234',
      packages: [
        { id: 'ml-wkp', title: 'Weekly Diamond Pass', amount: '220 Dia Value', bonus: '7-Day Instant Pass', priceMmk: 7200, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-weekly-pass.png' },
        { id: 'ml-86', title: '86 Diamonds', amount: '78 + 8 Bonus', bonus: 'Instant Auto', priceMmk: 5600, badge: '', badgeTone: '', icon: '/assets/images/item-dia-single.png' },
        { id: 'ml-172', title: '172 Diamonds', amount: '156 + 16 Bonus', bonus: 'Most Popular', priceMmk: 11100, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-dia-small.png' },
        { id: 'ml-257', title: '257 Diamonds', amount: '234 + 23 Bonus', bonus: 'Instant Auto', priceMmk: 16500, badge: '', badgeTone: '', icon: '/assets/images/item-dia-small.png' },
        { id: 'ml-344', title: '344 Diamonds', amount: '312 + 32 Bonus', bonus: 'Fast Delivery', priceMmk: 22000, badge: '', badgeTone: '', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-514', title: '514 Diamonds', amount: '468 + 46 Bonus', bonus: 'Instant Auto', priceMmk: 32900, badge: '', badgeTone: '', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-706', title: '706 Diamonds', amount: '625 + 81 Bonus', bonus: 'Save 5% Today', priceMmk: 44500, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-dia-medium.png' },
        { id: 'ml-1412', title: '1,412 Diamonds', amount: '1,250 + 162 Bonus', bonus: 'Best Value Pack', priceMmk: 88500, badge: 'BEST VALUE', badgeTone: 'blue', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-2195', title: '2,195 Diamonds', amount: '1,860 + 335 Bonus', bonus: 'VIP Rate', priceMmk: 136000, badge: 'PRO', badgeTone: 'gold', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-3688', title: '3,688 Diamonds', amount: '3,099 + 589 Bonus', bonus: 'Bulk Savings', priceMmk: 228000, badge: '', badgeTone: '', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-5532', title: '5,532 Diamonds', amount: '4,649 + 883 Bonus', bonus: 'Max Tier Pack', priceMmk: 340000, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-dia-large.png' },
        { id: 'ml-twi', title: 'Twilight Pass', amount: 'Permanent Unlock', bonus: 'Official Pass', priceMmk: 36500, badge: 'PASS', badgeTone: 'blue', icon: '/assets/images/item-weekly-pass.png' },
      ],
    },
    {
      key: 'pubg',
      name: 'PUBG Mobile',
      shortName: 'PUBG',
      subtitle: 'Global Unknown Cash (UC)',
      logo: '/assets/images/game-pubg.png',
      heroIcon: '/assets/images/item-uc-small.png',
      accentColor: '#EAB308',
      currencyName: 'UC',
      requiresServerId: false,
      idPlaceholder: '5123456789',
      serverPlaceholder: '',
      packages: [
        { id: 'pubg-60', title: '60 UC', amount: '60 UC Global', bonus: 'Instant Auto', priceMmk: 3800, badge: '', badgeTone: '', icon: '/assets/images/item-uc-small.png' },
        { id: 'pubg-325', title: '325 UC', amount: '300 + 25 Bonus', bonus: 'Royale Starter', priceMmk: 18900, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-uc-small.png' },
        { id: 'pubg-660', title: '660 UC', amount: '600 + 60 Bonus', bonus: 'Royale Pass', priceMmk: 37500, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-1800', title: '1,800 UC', amount: '1,500 + 300 Bonus', bonus: 'Popular Bundle', priceMmk: 94500, badge: '', badgeTone: '', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-3850', title: '3,850 UC', amount: '3,000 + 850 Bonus', bonus: 'Save 6% Today', priceMmk: 186000, badge: '-6% OFF', badgeTone: 'red', icon: '/assets/images/item-uc-large.png' },
        { id: 'pubg-8100', title: '8,100 UC', amount: '6,000 + 2,100 Bonus', bonus: 'Pro Squad Pack', priceMmk: 368000, badge: 'BEST VALUE', badgeTone: 'gold', icon: '/assets/images/item-uc-large.png' },
      ],
    },
    {
      key: 'freefire',
      name: 'Garena Free Fire',
      shortName: 'Free Fire',
      subtitle: 'Official Direct Diamonds',
      logo: '/assets/images/game-freefire.png',
      heroIcon: '/assets/images/item-ff-dia-small.png',
      accentColor: '#EF4444',
      currencyName: 'Diamonds',
      requiresServerId: false,
      idPlaceholder: '2145678901',
      serverPlaceholder: '',
      packages: [
        { id: 'ff-wkm', title: 'Weekly Membership', amount: '450 Dia Value', bonus: 'Daily Claim', priceMmk: 6800, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-weekly-pass.png' },
        { id: 'ff-100', title: '100 Diamonds', amount: '100 + 10 Bonus', bonus: 'Instant Auto', priceMmk: 3900, badge: '', badgeTone: '', icon: '/assets/images/item-ff-dia-small.png' },
        { id: 'ff-310', title: '310 Diamonds', amount: '310 + 31 Bonus', bonus: 'Instant Auto', priceMmk: 11500, badge: '', badgeTone: '', icon: '/assets/images/item-ff-dia-small.png' },
        { id: 'ff-520', title: '520 Diamonds', amount: '520 + 52 Bonus', bonus: 'Most Popular', priceMmk: 19200, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-1060', title: '1,060 Diamonds', amount: '1,060 + 106 Bonus', bonus: 'Save 5% Today', priceMmk: 38200, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-2180', title: '2,180 Diamonds', amount: '2,180 + 218 Bonus', bonus: 'Best Value', priceMmk: 76500, badge: 'BEST VALUE', badgeTone: 'gold', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-5600', title: '5,600 Diamonds', amount: '5,600 + 560 Bonus', bonus: 'Max Pack', priceMmk: 192000, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-ff-dia-large.png' },
        { id: 'ff-mth', title: 'Monthly Membership', amount: '2,600 Dia Value', bonus: 'Official Pass', priceMmk: 32500, badge: 'PASS', badgeTone: 'blue', icon: '/assets/images/item-weekly-pass.png' },
      ],
    },
  ],
  liveMatch: {
    isLive: true,
    game: 'Mobile Legends: Bang Bang',
    matchTitle: 'TCG CHAMPIONSHIP SERIES — GRAND SHOWMATCH',
    formatLabel: 'GRAND FINALS • BO3 • MATCH 2',
    modeLabel: '5v5 • Live Broadcast',
    qualityLabel: '1080p60',
    streamUrl: '',
    streamType: 'hls',
    teamA: {
      name: 'YANGON ALPHA',
      shortName: 'YGN',
      logo: '/assets/images/team-alpha.png',
      score: 1,
    },
    teamB: {
      name: 'MANDALAY OMEGA',
      shortName: 'MDY',
      logo: '/assets/images/team-omega.png',
      score: 0,
    },
    likes: 1450,
    adBanner: {
      title: 'TCG OFFICIAL TOP-UP',
      subtitle: '24/7 Verified Diamonds & UC • Instant In-Game Delivery • KBZPay • WavePay • AYA Pay',
      ctaText: 'TOP-UP NOW',
      ctaUrl: '/',
    },
    updatedAt: new Date().toISOString(),
  },
  orders: [],
  users: [],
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
      id: 'hl-2',
      type: 'highlight',
      game: 'PUBG',
      title: 'Erangel Final Zone 1v4 M416 Squad Wipe',
      summary: 'နောက်ဆုံး Circle အတွင်း တစ်ဦးတည်း ကျန်နေချိန် Squad တစ်ခုလုံးကို အနိုင်ယူသွားသည့် အကောင်းဆုံး Clutch။',
      videoUrl: '',
      thumbnail: '/assets/images/live-stage-bg.jpg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'news-1',
      type: 'news',
      game: 'MLBB',
      title: 'TCG Weekend 1v1 / 2v2 / 3v3 / 5v5 Open Tournament စာရင်းစတင်လက်ခံနေပြီ',
      summary: 'မည်သည့် Team မဆို Profile ဖွင့်ပြီး ဝင်ရောက်ယှဉ်ပြိုင်နိုင်ပါသည်။ ပွဲစဉ်များကို TCG Live Arena တွင် တိုက်ရိုက်ထုတ်လွှင့်သွားမည်။',
      videoUrl: '',
      thumbnail: '/assets/images/live-stage-bg.jpg',
      createdAt: new Date().toISOString(),
    },
  ],
  systemLogs: [
    {
      id: 'log-init',
      level: 'INFO',
      event: 'TCG Game Shop v2 Enterprise Server initialized',
      createdAt: new Date().toISOString(),
    },
  ],
};

function loadDB() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      return { ...DEFAULT_DB, ...raw };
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
  if (db.systemLogs.length > 200) db.systemLogs = db.systemLogs.slice(0, 200);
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

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  if (String(pin) !== String(ADMIN_PIN)) {
    return res.status(401).json({ ok: false, error: 'Admin PIN မမှန်ကန်ပါ။' });
  }
  next();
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

// ---------------------------------------------------------
// Public User APIs
// ---------------------------------------------------------
function withAssetVersion(url, v) {
  if (!url || !url.startsWith('/assets/images/')) return url;
  const clean = url.split('?')[0];
  return `${clean}?v=${v}`;
}

app.get('/api/bootstrap', (req, res) => {
  const m = loadManifest();
  const v = m.version || 1;
  const games = db.games.map((g) => ({
    ...g,
    logo: withAssetVersion(g.logo, v),
    heroIcon: withAssetVersion(g.heroIcon, v),
    packages: g.packages.map((p) => ({ ...p, icon: withAssetVersion(p.icon, v) })),
  }));
  const banks = db.banks.map((b) => ({
    ...b,
    logo: withAssetVersion(b.logo, v),
  }));
  res.json({
    ok: true,
    assetVersion: v,
    games,
    banks,
    liveMatch: db.liveMatch,
    highlights: db.highlights,
    viewerCount: liveViewerSockets.size,
  });
});

app.post('/api/verify-id', (req, res) => {
  const { gameKey, gameId, serverId } = req.body || {};
  const cleanId = String(gameId || '').trim();
  if (cleanId.length < 4) {
    return res.status(400).json({ ok: false, error: 'Game ID အနည်းဆုံး ၄ လုံး ထည့်ပါ။' });
  }
  if (gameKey === 'mlbb' && String(serverId || '').trim().length < 3) {
    return res.status(400).json({ ok: false, error: 'MLBB Server / Zone ID ထည့်ပါ။' });
  }
  const tag = gameKey === 'mlbb' ? `${cleanId} (${serverId})` : cleanId;
  res.json({
    ok: true,
    verified: true,
    displayTag: tag,
    statusText: `ID Verified • Player ${tag}`,
  });
});

app.post('/api/orders', (req, res) => {
  const { gameKey, gameId, serverId, packageId, bankKey, txnId, senderName, slipBase64, userId } = req.body || {};
  const game = db.games.find((g) => g.key === gameKey);
  if (!game) return res.status(400).json({ ok: false, error: 'ဂိမ်းရွေးချယ်မှု မမှန်ကန်ပါ။' });
  const pkg = game.packages.find((p) => p.id === packageId);
  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(400).json({ ok: false, error: 'ဘဏ်ရွေးချယ်မှု မမှန်ကန်ပါ။' });

  const validation = validateOrderSubmission(
    { gameId, serverId, pkg, bankKey, txnId, senderName, slipBase64 },
    db.orders
  );
  if (!validation.ok) {
    addLog('WARN', `Rejected invalid/duplicate order attempt (${game.shortName} ID: ${gameId})`);
    saveDB(db);
    return res.status(400).json({ ok: false, error: validation.errors.join(' ') });
  }

  const slipUrl = saveBase64Image(slipBase64, 'slip');
  const order = {
    id: `TCG-${Date.now().toString().slice(-6)}`,
    userId: userId || 'GUEST',
    gameKey: game.key,
    gameName: game.shortName,
    gameFullName: game.name,
    gameId: String(gameId).trim(),
    serverId: String(serverId || '').trim(),
    packageId: pkg.id,
    packageTitle: pkg.title,
    packageAmount: pkg.amount,
    priceMmk: pkg.priceMmk,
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
  addLog('INFO', `New Top-Up Order ${order.id}: ${order.gameName} ${order.packageTitle} (${order.priceMmk} MMK) via ${order.bankName}`);
  saveDB(db);

  io.emit('admin:new-order', order);
  res.json({ ok: true, order });
});

app.get('/api/orders/track', (req, res) => {
  const { orderId, userId } = req.query;
  let list = [];
  if (orderId) {
    list = db.orders.filter((o) => o.id.toUpperCase() === String(orderId).trim().toUpperCase());
  } else if (userId) {
    list = db.orders.filter((o) => o.userId === userId);
  }
  res.json({ ok: true, orders: list.slice(0, 30) });
});

app.post('/api/profile', (req, res) => {
  const { userId, name, phone, avatarBase64, mlbbId, mlbbServer, pubgId, ffId } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ ok: false, error: 'အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ။' });
  }
  if (!phone || String(phone).trim().length < 7) {
    return res.status(400).json({ ok: false, error: 'ဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်ပါ။' });
  }

  let profile = userId ? db.users.find((u) => u.userId === userId) : null;
  const savedAvatar = avatarBase64 ? saveBase64Image(avatarBase64, 'avatar') : null;

  if (!profile) {
    profile = {
      userId: `TCG-${Math.floor(1000 + Math.random() * 9000)}`,
      name: String(name).trim(),
      phone: String(phone).trim(),
      avatar: savedAvatar || '/assets/images/tcg-emblem-blue.png',
      mlbbId: String(mlbbId || '').trim(),
      mlbbServer: String(mlbbServer || '').trim(),
      pubgId: String(pubgId || '').trim(),
      ffId: String(ffId || '').trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.users.unshift(profile);
    addLog('INFO', `New Member Profile registered: ${profile.name} (${profile.userId})`);
  } else {
    profile.name = String(name).trim();
    profile.phone = String(phone).trim();
    if (savedAvatar) profile.avatar = savedAvatar;
    profile.mlbbId = String(mlbbId || '').trim();
    profile.mlbbServer = String(mlbbServer || '').trim();
    profile.pubgId = String(pubgId || '').trim();
    profile.ffId = String(ffId || '').trim();
    profile.updatedAt = new Date().toISOString();
  }

  saveDB(db);
  res.json({ ok: true, profile });
});

app.get('/api/live/state', (req, res) => {
  const userId = req.query.userId || '';
  res.json({
    ok: true,
    liveMatch: db.liveMatch,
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
  addLog('WARN', `Chat Report ${report.id} filed against ${report.reportedUserName} (${report.reason})`);
  saveDB(db);
  io.emit('admin:new-report', report);
  res.json({ ok: true, report });
});

app.get('/api/highlights', (req, res) => {
  res.json({ ok: true, items: db.highlights });
});

// Bank Auto-Verify Webhook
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
    const dlv = await deliverTopUpOrder(order);
    order.status = 'DELIVERED';
    order.supplierRef = dlv.supplierRef;
    order.statusNote = `ဘဏ်ငွေဝင်ကြောင်း Auto အတည်ပြုပြီး ဂိမ်းထဲ ပို့ဆောင်ပြီးပါပြီ (Ref: ${dlv.supplierRef})`;
    order.updatedAt = new Date().toISOString();
    addLog('SUCCESS', `Webhook Auto-Delivered Order ${order.id} (Ref: ${dlv.supplierRef})`);
    saveDB(db);
    io.emit('order:updated', order);
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ---------------------------------------------------------
// Private Admin Console APIs (Completely Separated)
// ---------------------------------------------------------
app.post('/api/admin/login', (req, res) => {
  const { pin } = req.body || {};
  if (String(pin) === String(ADMIN_PIN)) {
    addLog('INFO', 'Root Admin #001 authenticated into TCG Admin Center');
    saveDB(db);
    return res.json({ ok: true });
  }
  addLog('WARN', 'Failed Admin PIN login attempt blocked');
  saveDB(db);
  res.status(401).json({ ok: false, error: 'Admin Security PIN မှားယွင်းနေပါသည်။' });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  res.json({
    ok: true,
    orders: db.orders,
    banks: db.banks,
    liveMatch: db.liveMatch,
    comments: db.comments.slice(-100),
    reports: db.reports,
    bans: db.bans,
    highlights: db.highlights,
    users: db.users,
    systemLogs: db.systemLogs.slice(0, 100),
    viewerCount: liveViewerSockets.size,
    uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
  });
});

app.post('/api/admin/orders/:id/approve', requireAdmin, async (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ ok: false, error: 'Order မတွေ့ပါ။' });
  if (order.status === 'DELIVERED') return res.json({ ok: true, order });

  try {
    const dlv = await deliverTopUpOrder(order);
    order.status = 'DELIVERED';
    order.supplierRef = dlv.supplierRef;
    order.statusNote = `ငွေလွှဲအစစ်အမှန် အတည်ပြုပြီး ဂိမ်းအကောင့်ထဲ ပို့ဆောင်ပြီးပါပြီ (Ref: ${dlv.supplierRef})`;
    order.updatedAt = new Date().toISOString();
    addLog('SUCCESS', `Admin Approved & Delivered ${order.id} (${order.gameName} ${order.packageTitle} -> ID ${order.gameId})`);
    saveDB(db);
    io.emit('order:updated', order);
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
  addLog('WARN', `Admin Rejected Fake/Unpaid Order ${order.id} (${order.statusNote})`);
  saveDB(db);
  io.emit('order:updated', order);
  res.json({ ok: true, order });
});

app.post('/api/admin/banks', requireAdmin, (req, res) => {
  const { banks } = req.body || {};
  if (!Array.isArray(banks)) return res.status(400).json({ ok: false, error: 'Invalid bank data' });
  db.banks = banks;
  addLog('INFO', 'Admin updated Myanmar payment bank account settings');
  saveDB(db);
  res.json({ ok: true, banks: db.banks });
});

app.post('/api/admin/live', requireAdmin, (req, res) => {
  const body = req.body || {};
  const lm = db.liveMatch;

  if (typeof body.isLive === 'boolean') lm.isLive = body.isLive;
  if (body.game !== undefined) lm.game = String(body.game);
  if (body.matchTitle !== undefined) lm.matchTitle = String(body.matchTitle);
  if (body.formatLabel !== undefined) lm.formatLabel = String(body.formatLabel);
  if (body.modeLabel !== undefined) lm.modeLabel = String(body.modeLabel);
  if (body.streamUrl !== undefined) lm.streamUrl = String(body.streamUrl).trim();
  if (body.streamType !== undefined) lm.streamType = body.streamType === 'iframe' ? 'iframe' : 'hls';

  if (body.teamAName !== undefined) lm.teamA.name = String(body.teamAName);
  if (body.teamBName !== undefined) lm.teamB.name = String(body.teamBName);
  if (body.teamAScore !== undefined) lm.teamA.score = Math.max(0, Number(body.teamAScore) || 0);
  if (body.teamBScore !== undefined) lm.teamB.score = Math.max(0, Number(body.teamBScore) || 0);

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

  lm.updatedAt = new Date().toISOString();
  addLog('INFO', `Live Broadcast updated: ${lm.teamA.name} (${lm.teamA.score}) : (${lm.teamB.score}) ${lm.teamB.name} [${lm.isLive ? 'LIVE' : 'OFFLINE'}]`);
  saveDB(db);
  io.emit('live:match-updated', lm);
  res.json({ ok: true, liveMatch: lm });
});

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
  db.reports.forEach((r) => {
    if (r.reportedUserId === userId) r.status = 'ACTION_TAKEN';
  });

  addLog('WARN', `Moderation Action: ${banRecord.userName} (${isPerm ? 'Permanent Ban' : `${durationHours}h Timeout`})`);
  saveDB(db);
  io.emit('live:user-banned', banRecord);
  io.emit('live:comments-sync', db.comments.slice(-80));
  res.json({ ok: true, ban: banRecord });
});

app.post('/api/admin/unban', requireAdmin, (req, res) => {
  const { userId } = req.body || {};
  db.bans = db.bans.filter((b) => b.userId !== userId);
  addLog('INFO', `Moderation: Unbanned user ${userId}`);
  saveDB(db);
  io.emit('live:user-unbanned', { userId });
  res.json({ ok: true });
});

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


// Official Assets Manager APIs (Auto-Fetch from Play Store / App Store / Wiki + Custom PNG/URL Override)
app.get('/api/admin/assets', requireAdmin, (req, res) => {
  const manifest = loadManifest();
  const allDefs = [...OFFICIAL_APPS, ...OFFICIAL_CURRENCIES];
  const items = allDefs.map((def) => {
    const saved = manifest.items[def.key];
    return (
      saved || {
        key: def.key,
        file: def.file,
        urlPath: `/assets/images/${def.file}`,
        label: def.label,
        category: def.category,
        status: 'fallback',
        source: 'Local Fallback',
        sourceUrl: '',
        updatedAt: null,
      }
    );
  });
  res.json({ ok: true, version: manifest.version || Date.now(), items });
});

app.post('/api/admin/assets/sync', requireAdmin, async (req, res) => {
  try {
    const force = Boolean(req.body?.force);
    const result = await syncAllOfficialAssets({ force, silent: false });
    addLog('SUCCESS', `Official Logos & Currency Synced (${result.items.filter((x) => x.status === 'official').length}/${result.items.length} official)`);
    saveDB(db);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/admin/assets/override', requireAdmin, async (req, res) => {
  const { key, imageBase64, imageUrl } = req.body || {};
  const allDefs = [...OFFICIAL_APPS, ...OFFICIAL_CURRENCIES];
  const def = allDefs.find((d) => d.key === key);
  if (!def) return res.status(400).json({ ok: false, error: 'Asset key မမှန်ကန်ပါ။' });

  const dest = path.join(__dirname, 'public', 'assets', 'images', def.file);
  let sourceLabel = 'Custom Admin Upload';
  let sourceUrl = '';

  if (imageBase64 && imageBase64.startsWith('data:image/')) {
    const match = imageBase64.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (!match) return res.status(400).json({ ok: false, error: 'Image format မမှန်ကန်ပါ။' });
    fs.writeFileSync(dest, Buffer.from(match[1], 'base64'));
  } else if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
    const ok = await downloadImageToFile(imageUrl.trim(), dest);
    if (!ok) return res.status(400).json({ ok: false, error: 'ပေးထားသော URL မှ ပုံဒေါင်းလုဒ်ဆွဲ၍မရပါ။ တိုက်ရိုက် PNG/JPG URL ထည့်ပါ။' });
    sourceLabel = 'Custom Direct URL';
    sourceUrl = imageUrl.trim();
  } else {
    return res.status(400).json({ ok: false, error: 'ပုံဖိုင် (PNG/JPG) သို့မဟုတ် Image URL တစ်ခုခု ထည့်ပါ။' });
  }

  const manifest = loadManifest();
  manifest.items[def.key] = {
    key: def.key,
    file: def.file,
    urlPath: `/assets/images/${def.file}`,
    label: def.label,
    category: def.category,
    status: 'custom',
    source: sourceLabel,
    sourceUrl,
    updatedAt: new Date().toISOString(),
  };
  manifest.version = Date.now();
  saveManifest(manifest);
  addLog('INFO', `Admin updated official asset: ${def.file} (${sourceLabel})`);
  saveDB(db);
  res.json({ ok: true, version: manifest.version, item: manifest.items[def.key] });
});

// ---------------------------------------------------------
// Socket.IO Real-time Sync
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

app.get('/live', (req, res) => res.sendFile(path.join(__dirname, 'public', 'live.html')));
app.get('/highlights', (req, res) => res.sendFile(path.join(__dirname, 'public', 'highlights.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

server.listen(PORT, () => {
  console.log(`TCG Game Shop v3 running at http://localhost:${PORT}`);
  console.log(`Private Admin Center: http://localhost:${PORT}/admin.html (PIN: ${ADMIN_PIN})`);

  // Auto-fetch real official Game/Bank/Diamond/UC logos on startup if not yet synced
  const m = loadManifest();
  const syncedCount = Object.values(m.items || {}).filter((x) => x.status === 'official' || x.status === 'custom').length;
  if (syncedCount < 7) {
    console.log('[TCG] Fetching official publisher logos from Google Play, App Store & Game CDNs...');
    syncAllOfficialAssets({ force: false, silent: false }).catch((err) =>
      console.error('[TCG] Background asset sync warning:', err.message)
    );
  }
});
