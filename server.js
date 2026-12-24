require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');
const { validateOrderSubmission } = require('./services/paymentVerifier');
const { deliverTopUpOrder } = require('./services/topupSupplier');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || '25092026';

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------
// Persistent JSON Database (Zero native build issues in Termux/Render)
// ---------------------------------------------------------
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
      logo: '/assets/logos/kbzpay.svg',
      accountName: 'TCG GAME SHOP (U AUNG)',
      accountNumber: '09-778899001',
      note: 'ငွေလွှဲမှတ်ချက်တွင် Game ID ထည့်ရေးပေးပါ',
    },
    {
      key: 'wavepay',
      name: 'WavePay',
      logo: '/assets/logos/wavepay.svg',
      accountName: 'TCG GAME SHOP',
      accountNumber: '09-965544332',
      note: 'Wave Account မှတိုက်ရိုက်လွှဲပြီး Transaction ID ထည့်ပါ',
    },
    {
      key: 'ayapay',
      name: 'AYA Pay',
      logo: '/assets/logos/ayapay.svg',
      accountName: 'TCG ESPORTS CO.',
      accountNumber: '09-421100889',
      note: 'AYA Pay / AYA Mobile Banking လက်ခံသည်',
    },
    {
      key: 'cbpay',
      name: 'CB Pay',
      logo: '/assets/logos/cbpay.svg',
      accountName: 'TCG GAME SHOP',
      accountNumber: '0018-6005-0009-4421',
      note: 'CB Pay / CB Bank Account Transfer',
    },
  ],
  games: [
    {
      key: 'mlbb',
      name: 'Mobile Legends: Bang Bang',
      shortName: 'MLBB',
      logo: '/assets/logos/mlbb.svg',
      currencyIcon: '/assets/logos/diamond-mlbb.svg',
      currencyName: 'Diamonds',
      requiresServerId: true,
      idPlaceholder: '123456789',
      serverPlaceholder: '1234',
      packages: [
        { id: 'ml-wkp', title: 'Weekly Diamond Pass', amount: 'Weekly Pass', bonus: '220 Dia Value', priceMmk: 7200, badge: 'HOT' },
        { id: 'ml-twi', title: 'Twilight Pass', amount: 'Twilight Pass', bonus: 'Instant Unlock', priceMmk: 36500, badge: 'PASS' },
        { id: 'ml-86', title: '86 Diamonds', amount: '78 + 8 Bonus', bonus: 'Instant Auto', priceMmk: 5600, badge: '' },
        { id: 'ml-172', title: '172 Diamonds', amount: '156 + 16 Bonus', bonus: 'Popular', priceMmk: 11100, badge: 'TOP' },
        { id: 'ml-257', title: '257 Diamonds', amount: '234 + 23 Bonus', bonus: 'Instant Auto', priceMmk: 16500, badge: '' },
        { id: 'ml-344', title: '344 Diamonds', amount: '312 + 32 Bonus', bonus: 'Best Value', priceMmk: 22000, badge: '' },
        { id: 'ml-514', title: '514 Diamonds', amount: '468 + 46 Bonus', bonus: 'Instant Auto', priceMmk: 32900, badge: '' },
        { id: 'ml-706', title: '706 Diamonds', amount: '625 + 81 Bonus', bonus: '-5% OFF', priceMmk: 44500, badge: 'SALE' },
        { id: 'ml-1412', title: '1412 Diamonds', amount: '1250 + 162 Bonus', bonus: 'VIP Rate', priceMmk: 88500, badge: '' },
        { id: 'ml-2195', title: '2195 Diamonds', amount: '1860 + 335 Bonus', bonus: 'VIP Rate', priceMmk: 136000, badge: 'PRO' },
        { id: 'ml-3688', title: '3688 Diamonds', amount: '3099 + 589 Bonus', bonus: 'Bulk Save', priceMmk: 228000, badge: '' },
        { id: 'ml-5532', title: '5532 Diamonds', amount: '4649 + 883 Bonus', bonus: 'Max Pack', priceMmk: 340000, badge: 'VIP' },
      ],
    },
    {
      key: 'pubg',
      name: 'PUBG Mobile (Global)',
      shortName: 'PUBG',
      logo: '/assets/logos/pubg.svg',
      currencyIcon: '/assets/logos/uc-pubg.svg',
      currencyName: 'UC',
      requiresServerId: false,
      idPlaceholder: '5123456789',
      serverPlaceholder: '',
      packages: [
        { id: 'pubg-60', title: '60 UC', amount: '60 UC', bonus: 'Global Server', priceMmk: 3800, badge: '' },
        { id: 'pubg-325', title: '325 UC', amount: '300 + 25 Bonus', bonus: 'RP Starter', priceMmk: 18900, badge: 'HOT' },
        { id: 'pubg-660', title: '660 UC', amount: '600 + 60 Bonus', bonus: 'Royale Pass', priceMmk: 37500, badge: 'TOP' },
        { id: 'pubg-1800', title: '1800 UC', amount: '1500 + 300 Bonus', bonus: 'Popular Pack', priceMmk: 94500, badge: '' },
        { id: 'pubg-3850', title: '3850 UC', amount: '3000 + 850 Bonus', bonus: '-6% OFF', priceMmk: 186000, badge: 'SALE' },
        { id: 'pubg-8100', title: '8100 UC', amount: '6000 + 2100 Bonus', bonus: 'Pro Pack', priceMmk: 368000, badge: 'VIP' },
      ],
    },
    {
      key: 'freefire',
      name: 'Garena Free Fire',
      shortName: 'Free Fire',
      logo: '/assets/logos/freefire.svg',
      currencyIcon: '/assets/logos/diamond-ff.svg',
      currencyName: 'Diamonds',
      requiresServerId: false,
      idPlaceholder: '2145678901',
      serverPlaceholder: '',
      packages: [
        { id: 'ff-wkm', title: 'Weekly Membership', amount: '450 Dia Total', bonus: 'Daily Claim', priceMmk: 6800, badge: 'HOT' },
        { id: 'ff-mth', title: 'Monthly Membership', amount: '2600 Dia Total', bonus: 'Best Value', priceMmk: 32500, badge: 'PASS' },
        { id: 'ff-100', title: '100 Diamonds', amount: '100 + 10 Bonus', bonus: 'Instant Auto', priceMmk: 3900, badge: '' },
        { id: 'ff-310', title: '310 Diamonds', amount: '310 + 31 Bonus', bonus: 'Instant Auto', priceMmk: 11500, badge: '' },
        { id: 'ff-520', title: '520 Diamonds', amount: '520 + 52 Bonus', bonus: 'Popular', priceMmk: 19200, badge: 'TOP' },
        { id: 'ff-1060', title: '1060 Diamonds', amount: '1060 + 106 Bonus', bonus: '-5% OFF', priceMmk: 38200, badge: 'SALE' },
        { id: 'ff-2180', title: '2180 Diamonds', amount: '2180 + 218 Bonus', bonus: 'Pro Pack', priceMmk: 76500, badge: '' },
        { id: 'ff-5600', title: '5600 Diamonds', amount: '5600 + 560 Bonus', bonus: 'Max Pack', priceMmk: 192000, badge: 'VIP' },
      ],
    },
  ],
  liveMatch: {
    isLive: true,
    game: 'Mobile Legends: Bang Bang',
    matchTitle: 'TCG Championship Series — Grand Showmatch',
    formatLabel: '5v5 • BO3',
    streamUrl: '',
    streamType: 'hls', // hls | iframe
    teamA: {
      name: 'YANGON ALPHA',
      logo: '/assets/logos/team-alpha.svg',
      score: 1,
    },
    teamB: {
      name: 'MANDALAY OMEGA',
      logo: '/assets/logos/team-omega.svg',
      score: 0,
    },
    likes: 128,
    adBanner: {
      title: 'TCG OFFICIAL TOP-UP PROMO',
      subtitle: 'Weekly Diamond Pass 7,200 MMK • ၂၄ နာရီ Auto စစ်ဆေးပို့ဆောင်စနစ်',
      ctaText: 'အခုဝယ်မည်',
      ctaUrl: '/',
    },
    updatedAt: new Date().toISOString(),
  },
  orders: [],
  users: [],
  comments: [
    {
      id: 'c-init-1',
      userId: 'TCG-SYSTEM',
      userName: 'TCG Broadcast Desk',
      avatar: '/assets/logos/tcg-logo.svg',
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
      title: 'Lancelot 1v5 Savage Clutch — TCG Invitational Semi-Final',
      summary: 'Lord Fight အတွင်း နောက်ဆုံးစက္ကန့်အလိုတွင် Lancelot ၏ အကောင်းဆုံး Savage ဖြတ်တိုက်မှု Highlight ဗီဒီယို။',
      videoUrl: '',
      thumbnail: '/assets/logos/mlbb.svg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'hl-2',
      type: 'highlight',
      game: 'PUBG',
      title: 'Erangel Final Zone 1v4 M416 Squad Wipe',
      summary: 'နောက်ဆုံး Circle အတွင်း တစ်ဦးတည်း ကျန်နေချိန် Squad တစ်ခုလုံးကို အနိုင်ယူသွားသည့် အကောင်းဆုံး Clutch။',
      videoUrl: '',
      thumbnail: '/assets/logos/pubg.svg',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'news-1',
      type: 'news',
      game: 'MLBB',
      title: 'TCG Weekend 1v1 / 3v3 / 5v5 Open Tournament စာရင်းစတင်လက်ခံနေပြီ',
      summary: 'မည်သည့် Team မဆို Profile ဖွင့်ပြီး ဝင်ရောက်ယှဉ်ပြိုင်နိုင်ပါသည်။ ပွဲစဉ်များကို TCG Live Arena တွင် တိုက်ရိုက်ထုတ်လွှင့်သွားမည်။',
      videoUrl: '',
      thumbnail: '/assets/logos/tcg-logo.svg',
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

// Helper: Save base64 image safely to /public/uploads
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

// Helper: Admin Auth Middleware
function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  if (String(pin) !== String(ADMIN_PIN)) {
    return res.status(401).json({ ok: false, error: 'Admin PIN မမှန်ကန်ပါ။' });
  }
  next();
}

// Helper: Check active ban/timeout
function getActiveBan(userId) {
  if (!userId) return null;
  const now = Date.now();
  db.bans = db.bans.filter((b) => b.permanent || (b.expiresAt && new Date(b.expiresAt).getTime() > now));
  return db.bans.find((b) => b.userId === userId) || null;
}

// Basic profanity guard (Myanmar + English)
const BLOCKED_WORDS = ['fuck', 'shit', 'bitch', 'scam', 'လီး', 'စောက်', 'ဖာသည်', 'ခွေးမသား'];
function containsAbuse(text) {
  const lower = String(text || '').toLowerCase();
  return BLOCKED_WORDS.some((w) => lower.includes(w));
}

// ---------------------------------------------------------
// Public REST API Routes
// ---------------------------------------------------------
app.get('/api/bootstrap', (req, res) => {
  res.json({
    ok: true,
    games: db.games,
    banks: db.banks,
    liveMatch: db.liveMatch,
    highlights: db.highlights,
    viewerCount: liveViewerSockets.size,
  });
});

// Verify Game IGN preview (Clean lookup hook; plug real Nickname API here later)
app.post('/api/verify-id', (req, res) => {
  const { gameKey, gameId, serverId } = req.body || {};
  const cleanId = String(gameId || '').trim();
  if (cleanId.length < 4) {
    return res.status(400).json({ ok: false, error: 'Game ID မှန်ကန်စွာ ထည့်ပါ။' });
  }
  if (gameKey === 'mlbb' && String(serverId || '').trim().length < 3) {
    return res.status(400).json({ ok: false, error: 'MLBB Server / Zone ID ထည့်ပါ။' });
  }
  res.json({
    ok: true,
    verified: true,
    displayTag: gameKey === 'mlbb' ? `ID ${cleanId} (${serverId})` : `ID ${cleanId}`,
    statusText: 'ID ပုံစံမှန်ကန်ပါသည် • ငွေလွှဲပြေစာတင်၍ ဝယ်ယူနိုင်ပါပြီ',
  });
});

// Submit Top-Up Order (Strictly Verified — Never delivers on fake slip)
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
    return res.status(400).json({ ok: false, error: validation.errors.join(' ') });
  }

  const slipUrl = saveBase64Image(slipBase64, 'slip');
  const order = {
    id: `TCG-${Date.now().toString().slice(-7)}`,
    userId: userId || 'GUEST',
    gameKey: game.key,
    gameName: game.name,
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
    statusNote: 'ငွေလွှဲအစစ်အမှန် စစ်ဆေးနေပါသည်။ ငွေဝင်ကြောင်းအတည်ပြုပြီးမှ ဂိမ်းထဲ Auto ပို့ဆောင်ပေးပါမည်။',
    supplierRef: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.orders.unshift(order);
  saveDB(db);

  io.emit('admin:new-order', order);
  res.json({ ok: true, order });
});

// Track Order by Order ID or User ID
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

// User Profile Create / Update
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
      userId: `TCG-${Math.floor(100000 + Math.random() * 900000)}`,
      name: String(name).trim(),
      phone: String(phone).trim(),
      avatar: savedAvatar || '/assets/logos/tcg-logo.svg',
      mlbbId: String(mlbbId || '').trim(),
      mlbbServer: String(mlbbServer || '').trim(),
      pubgId: String(pubgId || '').trim(),
      ffId: String(ffId || '').trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.users.unshift(profile);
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

app.get('/api/profile/:userId', (req, res) => {
  const profile = db.users.find((u) => u.userId === req.params.userId);
  if (!profile) return res.status(404).json({ ok: false, error: 'Profile မတွေ့ပါ။' });
  const orders = db.orders.filter((o) => o.userId === profile.userId);
  const ban = getActiveBan(profile.userId);
  res.json({ ok: true, profile, orders, ban });
});

// Live Comments & Reports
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
    reason: reason || 'စည်းကမ်းဖောက်ဖျက်မှု / ဆဲဆိုမှု',
    reporterId: reporterId || 'GUEST',
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  saveDB(db);
  io.emit('admin:new-report', report);
  res.json({ ok: true, report });
});

// Highlights & News
app.get('/api/highlights', (req, res) => {
  res.json({ ok: true, items: db.highlights });
});

// ---------------------------------------------------------
// Bank Auto-Verify Webhook (Optional Real Bank SMS / Merchant API Hook)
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
  if (!order) return res.status(404).json({ ok: false, error: 'Matching pending order not found' });

  try {
    const dlv = await deliverTopUpOrder(order);
    order.status = 'DELIVERED';
    order.supplierRef = dlv.supplierRef;
    order.statusNote = `ဘဏ်ငွေဝင်ကြောင်း Auto အတည်ပြုပြီး ဂိမ်းထဲ ပို့ဆောင်ပြီးပါပြီ (Ref: ${dlv.supplierRef})`;
    order.updatedAt = new Date().toISOString();
    saveDB(db);
    io.emit('order:updated', order);
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ---------------------------------------------------------
// Admin API Routes (Protected by ADMIN_PIN)
// ---------------------------------------------------------
app.post('/api/admin/login', (req, res) => {
  const { pin } = req.body || {};
  if (String(pin) === String(ADMIN_PIN)) {
    return res.json({ ok: true });
  }
  res.status(401).json({ ok: false, error: 'Admin PIN မှားယွင်းနေပါသည်။' });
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
    viewerCount: liveViewerSockets.size,
  });
});

// Approve Order & Auto-Send via Top-Up Supplier Adapter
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
    saveDB(db);
    io.emit('order:updated', order);
    res.json({ ok: true, order });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Reject Order (Fake / Unreceived Slip — Zero Diamonds Sent)
app.post('/api/admin/orders/:id/reject', requireAdmin, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ ok: false, error: 'Order မတွေ့ပါ။' });

  order.status = 'REJECTED';
  order.statusNote = req.body.reason || 'ငွေလွှဲအစစ်အမှန် မဝင်ရောက်ပါ (ပြေစာမမှန်ကန်ပါ) — ဂိမ်းထဲမပို့ဆောင်ပါ။';
  order.updatedAt = new Date().toISOString();
  saveDB(db);
  io.emit('order:updated', order);
  res.json({ ok: true, order });
});

// Update Bank Accounts
app.post('/api/admin/banks', requireAdmin, (req, res) => {
  const { banks } = req.body || {};
  if (!Array.isArray(banks)) return res.status(400).json({ ok: false, error: 'Invalid bank list' });
  db.banks = banks;
  saveDB(db);
  res.json({ ok: true, banks: db.banks });
});

// Update Live Broadcast / Score / Team Logos / Ad Banner
app.post('/api/admin/live', requireAdmin, (req, res) => {
  const body = req.body || {};
  const lm = db.liveMatch;

  if (typeof body.isLive === 'boolean') lm.isLive = body.isLive;
  if (body.game !== undefined) lm.game = String(body.game);
  if (body.matchTitle !== undefined) lm.matchTitle = String(body.matchTitle);
  if (body.formatLabel !== undefined) lm.formatLabel = String(body.formatLabel);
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
  saveDB(db);
  io.emit('live:match-updated', lm);
  res.json({ ok: true, liveMatch: lm });
});

// Ban / Timeout User (e.g., 1h, 22h, 24h, permanent)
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
    reason: reason || 'စည်းကမ်းဖောက်ဖျက်ခြင်း / မသင့်လျော်သောမှတ်ချက်',
    createdAt: new Date().toISOString(),
  };

  db.bans.unshift(banRecord);
  // Remove offending user's comments immediately
  db.comments = db.comments.filter((c) => c.userId !== userId);
  // Resolve matching reports
  db.reports.forEach((r) => {
    if (r.reportedUserId === userId) r.status = 'ACTION_TAKEN';
  });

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

app.delete('/api/admin/comments/:id', requireAdmin, (req, res) => {
  db.comments = db.comments.filter((c) => c.id !== req.params.id);
  saveDB(db);
  io.emit('live:comments-sync', db.comments.slice(-80));
  res.json({ ok: true });
});

// Publish / Delete Highlight or News
app.post('/api/admin/highlights', requireAdmin, (req, res) => {
  const { type, game, title, summary, videoUrl, thumbnailBase64 } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ခေါင်းစဉ်ထည့်ပါ။' });

  const thumb = thumbnailBase64
    ? saveBase64Image(thumbnailBase64, 'hl')
    : game === 'PUBG'
    ? '/assets/logos/pubg.svg'
    : game === 'Free Fire'
    ? '/assets/logos/freefire.svg'
    : '/assets/logos/mlbb.svg';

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
  saveDB(db);
  res.json({ ok: true, item });
});

app.delete('/api/admin/highlights/:id', requireAdmin, (req, res) => {
  db.highlights = db.highlights.filter((h) => h.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

// ---------------------------------------------------------
// Real-Time Socket.IO (True Viewer Count, Live Chat, Likes, Ban Sync)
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
    if (!cleanText) {
      if (ack) ack({ ok: false, error: 'မှတ်ချက်စာသား ရေးထည့်ပါ။' });
      return;
    }

    const activeBan = getActiveBan(userId);
    if (activeBan) {
      const msg = activeBan.permanent
        ? `သင့်အကောင့်ကို အမြဲတမ်းပိတ်ပင်ထားပါသည်။ (${activeBan.reason})`
        : `သင့်အကောင့်ကို ${activeBan.hours} နာရီ ယာယီပိတ်ထားပါသည်။ (${activeBan.reason})`;
      if (ack) ack({ ok: false, error: msg, ban: activeBan });
      return;
    }

    if (containsAbuse(cleanText)) {
      if (ack) ack({ ok: false, error: 'မသင့်လျော်သော စကားလုံးများ ပါဝင်နေသဖြင့် ပို့ခွင့်မပြုပါ။' });
      return;
    }

    const comment = {
      id: `c-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      userId: userId || `GUEST-${socket.id.slice(0, 5)}`,
      userName: String(userName || 'Viewer').trim().slice(0, 32),
      avatar: avatar || '/assets/logos/tcg-logo.svg',
      text: cleanText,
      createdAt: new Date().toISOString(),
    };

    db.comments.push(comment);
    if (db.comments.length > 250) db.comments = db.comments.slice(-250);
    saveDB(db);

    io.emit('live:new-comment', comment);
    if (ack) ack({ ok: true, comment });
  });

  socket.on('disconnect', () => {
    if (liveViewerSockets.has(socket.id)) {
      liveViewerSockets.delete(socket.id);
      io.emit('live:viewers', liveViewerSockets.size);
    }
  });
});

// Clean Routes for Dedicated Screens
app.get('/live', (req, res) => res.sendFile(path.join(__dirname, 'public', 'live.html')));
app.get('/highlights', (req, res) => res.sendFile(path.join(__dirname, 'public', 'highlights.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

server.listen(PORT, () => {
  console.log(`TCG Game Shop Server running at http://localhost:${PORT}`);
  console.log(`Admin Control Panel: http://localhost:${PORT}/admin.html (Default PIN: ${ADMIN_PIN})`);
});
