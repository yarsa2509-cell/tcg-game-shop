const v46Engine = require('./services/v46Engine');
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');

const { loadDB, saveDB } = require('./services/dbStore');
const { extractClientIp, resolveGeo, evaluateGeoRules, createGeoMiddleware } = require('./services/geoGuard');

const APP_VERSION = '46.0.0';
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PIN = String(process.env.ADMIN_PIN || '25092004');
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads');
const DOWNLOAD_DIR = path.join(PUBLIC_DIR, 'downloads');
const GH_SHOP_APK = process.env.SHOP_APK_URL || 'https://github.com/yarsa2509-cell/tcg-game-shop/releases/download/latest-apk/TIVO-SHOP.apk';
const GH_STUDIO_APK = process.env.STUDIO_APK_URL || 'https://github.com/yarsa2509-cell/tcg-game-shop/releases/download/latest-apk/TIVO-STUDIO.apk';

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DOWNLOAD_DIR)) fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

let db = loadDB();
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.set('trust proxy', true);
app.use(cors());
app.use(express.json({ limit: '55mb' }));
app.use(v46Engine.geoBlockMiddleware());
app.use(createGeoMiddleware(() => db.geoRules));
app.use(express.static(PUBLIC_DIR, { etag: true, maxAge: '0' }));

function addLog(level, message) {
  db.logs = Array.isArray(db.logs) ? db.logs : [];
  db.logs.unshift({ id: `log-${Date.now()}`, level, message: String(message).slice(0, 240), createdAt: new Date().toISOString() });
  db.logs = db.logs.slice(0, 150);
}

function saveBase64File(dataUrl, prefix = 'up', allowed = ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'apk', 'pdf', 'zip']) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/i);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 50 * 1024 * 1024) throw new Error('File exceeds 50MB limit');
  const extMap = {
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
    'video/mp4': 'mp4', 'video/webm': 'webm',
    'application/vnd.android.package-archive': 'apk',
    'application/octet-stream': 'apk', 'application/pdf': 'pdf', 'application/zip': 'zip',
  };
  const ext = extMap[mime] || 'bin';
  if (ext !== 'bin' && !allowed.includes(ext)) throw new Error(`Unsupported file type: ${mime}`);
  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buf);
  return { url: `/uploads/${fileName}`, fileName, sizeBytes: buf.length };
}

function getBearer(req) {
  const h = String(req?.headers?.authorization || '');
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

function getAuthUser(req) {
  const tok = getBearer(req);
  if (!tok || !db.sessions?.[tok]) return null;
  const uid = db.sessions[tok].userId;
  return (db.users || []).find((u) => u.userId === uid) || null;
}

function getAuthStudio(req) {
  const tok = getBearer(req);
  if (!tok || !db.studioSessions?.[tok]) return null;
  const sid = db.studioSessions[tok].studioId;
  return (db.studioAccounts || []).find((a) => a.studioId === sid) || null;
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, ...safe } = u;
  return safe;
}

function sanitizeStudio(a) {
  if (!a) return null;
  const { passwordHash, ...safe } = a;
  return safe;
}

function requireAuth(req, res, next) {
  const u = getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false, error: 'TIVO SHOP အကောင့် ဝင်ရောက်ရန် လိုအပ်ပါသည်' });
  if (u.banned) return res.status(403).json({ ok: false, error: u.banReason || 'အကောင့် ယာယီပိတ်ထားပါသည်' });
  req.authUser = u;
  next();
}

function requireStudio(req, res, next) {
  const a = getAuthStudio(req);
  if (!a) return res.status(401).json({ ok: false, error: 'TIVO STUDIO အကောင့် ဝင်ရောက်ရန် လိုအပ်ပါသည်' });
  if (a.banned) return res.status(403).json({ ok: false, error: a.banReason || 'Studio အကောင့် ယာယီပိတ်ထားပါသည်' });
  req.studioAccount = a;
  next();
}

function requireAdmin(req, res, next) {
  const pin = String(req.headers['x-admin-pin'] || req.body?.pin || '').trim();
  if (!pin || pin !== ADMIN_PIN) return res.status(401).json({ ok: false, error: 'Admin PIN မမှန်ကန်ပါ' });
  next();
}

function cmpSemVer(a, b) {
  const pa = String(a || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

// =========================================================================
// 1. META, UPDATES & SEPARATED APK DOWNLOAD ENDPOINTS
// =========================================================================
app.get('/api/about', (req, res) => {
  res.json({ ok: true, name: 'TIVO SHOP & TIVO STUDIO', version: APP_VERSION, time: new Date().toISOString() });
});

app.get('/api/app-update', (req, res) => {
  const u = db.appUpdate || {};
  const cv = String(req.headers['x-client-version'] || req.query.cv || '').trim();
  const blocked = Boolean(u.blockLegacyVersions && u.minSupportedVersion && cv && cmpSemVer(cv, u.minSupportedVersion) < 0);
  const localApk = path.join(DOWNLOAD_DIR, 'TIVO-SHOP.apk');
  res.json({ ok: true, version: APP_VERSION, update: { ...u, forceUpdate: blocked, apkAvailable: fs.existsSync(localApk), apkUrl: '/api/app-apk' } });
});

app.get('/api/studio-update', (req, res) => {
  const u = db.studioUpdate || {};
  const cv = String(req.headers['x-studio-version'] || req.query.cv || '').trim();
  const blocked = Boolean(u.blockLegacyVersions && u.minSupportedVersion && cv && cmpSemVer(cv, u.minSupportedVersion) < 0);
  const localApk = path.join(DOWNLOAD_DIR, 'TIVO-STUDIO.apk');
  res.json({ ok: true, version: APP_VERSION, update: { ...u, forceUpdate: blocked, apkAvailable: fs.existsSync(localApk), apkUrl: '/api/studio-apk' } });
});

app.get('/api/app-apk', (req, res) => {
  const localApk = path.join(DOWNLOAD_DIR, 'TIVO-SHOP.apk');
  if (fs.existsSync(localApk)) return res.download(localApk, 'TIVO-SHOP.apk');
  return res.redirect(302, GH_SHOP_APK);
});

app.get('/api/studio-apk', (req, res) => {
  const localApk = path.join(DOWNLOAD_DIR, 'TIVO-STUDIO.apk');
  if (fs.existsSync(localApk)) return res.download(localApk, 'TIVO-STUDIO.apk');
  return res.redirect(302, GH_STUDIO_APK);
});

// =========================================================================
// 2. USER AUTH (TIVO SHOP: TV-XXXXXX + SINGLE-STEP GOOGLE AUTH)
// =========================================================================
app.post('/api/auth/register', async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 48);
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const phone = String(b.phone || '').trim().slice(0, 24);
  if (name.length < 2) return res.status(400).json({ ok: false, error: 'အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ' });
  if (!email || !email.includes('@')) return res.status(400).json({ ok: false, error: 'Email မှန်ကန်စွာ ထည့်ပါ' });
  if (password.length < 6) return res.status(400).json({ ok: false, error: 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ' });
  if ((db.users || []).some((u) => u.email === email)) return res.status(409).json({ ok: false, error: 'ဤ Email ဖြင့် အကောင့်ရှိပြီးသားဖြစ်ပါသည်' });

  const userId = `TV-${Math.floor(100000 + Math.random() * 900000)}`;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    userId, name, email, phone, passwordHash,
    avatar: '/assets/images/tivo-logo.png?v=460',
    walletBalanceMmk: 0, walletHistory: [], inbox: [],
    verified: false, banned: false, banReason: '',
    createdAt: new Date().toISOString(),
  };
  db.users.unshift(user);
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { userId, createdAt: Date.now() };
  saveDB(db);
  addLog('INFO', `User registered: ${userId} (${email})`);
  res.json({ ok: true, token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = (db.users || []).find((u) => u.email === email || u.userId.toLowerCase() === email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash || ''))) {
    return res.status(401).json({ ok: false, error: 'Email (သို့) TV-ID နှင့် Password မမှန်ကန်ပါ' });
  }
  if (user.banned) return res.status(403).json({ ok: false, error: user.banReason || 'အကောင့် ပိတ်ထားပါသည်' });
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { userId: user.userId, createdAt: Date.now() };
  saveDB(db);
  res.json({ ok: true, token, user: sanitizeUser(user) });
});

app.post('/api/auth/google', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || email.split('@')[0] || 'TIVO User').trim().slice(0, 48);
  if (!email || !email.includes('@')) return res.status(400).json({ ok: false, error: 'Google Email ထည့်ပေးပါ' });
  let user = (db.users || []).find((u) => u.email === email);
  if (!user) {
    user = {
      userId: `TV-${Math.floor(100000 + Math.random() * 900000)}`,
      name, email, phone: '', passwordHash: '',
      avatar: '/assets/images/tivo-logo.png?v=460',
      walletBalanceMmk: 0, walletHistory: [], inbox: [],
      verified: false, banned: false, banReason: '',
      authProvider: 'google',
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(user);
  }
  if (user.banned) return res.status(403).json({ ok: false, error: user.banReason || 'အကောင့် ပိတ်ထားပါသည်' });
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { userId: user.userId, createdAt: Date.now() };
  saveDB(db);
  res.json({ ok: true, token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ ok: true, user: sanitizeUser(req.authUser) });
});

// =========================================================================
// 3. TIVO STUDIO AUTH (STRICTLY SEPARATED: ST-XXXXXX + OPTIONAL SHOP GATE)
// =========================================================================
app.post('/api/studio/auth/register', async (req, res) => {
  const b = req.body || {};
  const channelName = String(b.channelName || '').trim().slice(0, 48);
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const phone = String(b.phone || '').trim().slice(0, 24);
  if (channelName.length < 2) return res.status(400).json({ ok: false, error: 'Channel အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ' });
  if (!email || !email.includes('@')) return res.status(400).json({ ok: false, error: 'Email မှန်ကန်စွာ ထည့်ပါ' });
  if (password.length < 6) return res.status(400).json({ ok: false, error: 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ' });

  const linkedUser = (db.users || []).find((u) => u.email === email);
  if (db.studioConfig?.requireTivoShopAccount !== false && !linkedUser) {
    return res.status(403).json({ ok: false, error: 'TIVO STUDIO ဖွင့်ရန် ဤ Email ဖြင့် TIVO SHOP အကောင့် အရင်ဖွင့်ထားရန် လိုအပ်ပါသည်။' });
  }
  if ((db.studioAccounts || []).some((a) => a.email === email)) {
    return res.status(409).json({ ok: false, error: 'ဤ Email ဖြင့် Studio အကောင့် ရှိပြီးသားဖြစ်ပါသည်' });
  }
  const studioId = `ST-${Math.floor(100000 + Math.random() * 900000)}`;
  const passwordHash = await bcrypt.hash(password, 10);
  const acc = {
    studioId, linkedTivoUserId: linkedUser ? linkedUser.userId : '',
    channelName, email, phone, passwordHash,
    avatar: '/assets/images/studio-logo.png?v=460',
    studioVerified: false, banned: false, banReason: '',
    followersCount: 0, giftEarningsMmk: 0,
    createdAt: new Date().toISOString(),
  };
  db.studioAccounts.unshift(acc);
  const token = crypto.randomBytes(24).toString('hex');
  db.studioSessions[token] = { studioId, createdAt: Date.now() };
  saveDB(db);
  addLog('INFO', `Studio created: ${studioId} (${channelName})`);
  res.json({ ok: true, token, studioAccount: sanitizeStudio(acc) });
});

app.post('/api/studio/auth/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const acc = (db.studioAccounts || []).find((a) => a.email === email || a.studioId.toLowerCase() === email);
  if (!acc || !(await bcrypt.compare(password, acc.passwordHash || ''))) {
    return res.status(401).json({ ok: false, error: 'Studio Email/ST-ID နှင့် Password မမှန်ကန်ပါ' });
  }
  if (acc.banned) return res.status(403).json({ ok: false, error: acc.banReason || 'Studio အကောင့် ပိတ်ထားပါသည်' });
  const token = crypto.randomBytes(24).toString('hex');
  db.studioSessions[token] = { studioId: acc.studioId, createdAt: Date.now() };
  saveDB(db);
  res.json({ ok: true, token, studioAccount: sanitizeStudio(acc) });
});

app.post('/api/studio/auth/oauth-shop', requireAuth, (req, res) => {
  const u = req.authUser;
  let acc = (db.studioAccounts || []).find((a) => a.linkedTivoUserId === u.userId || a.email === u.email);
  if (!acc) {
    acc = {
      studioId: `ST-${Math.floor(100000 + Math.random() * 900000)}`,
      linkedTivoUserId: u.userId,
      channelName: `${u.name} Live`,
      email: u.email, phone: u.phone || '', passwordHash: '',
      avatar: '/assets/images/studio-logo.png?v=460',
      studioVerified: false, banned: false, banReason: '',
      followersCount: 0, giftEarningsMmk: 0,
      createdAt: new Date().toISOString(),
    };
    db.studioAccounts.unshift(acc);
  }
  if (acc.banned) return res.status(403).json({ ok: false, error: acc.banReason || 'Studio အကောင့် ပိတ်ထားပါသည်' });
  const token = crypto.randomBytes(24).toString('hex');
  db.studioSessions[token] = { studioId: acc.studioId, createdAt: Date.now() };
  saveDB(db);
  res.json({ ok: true, token, studioAccount: sanitizeStudio(acc) });
});

app.get('/api/studio/auth/me', requireStudio, (req, res) => {
  const acc = req.studioAccount;
  const fCount = (db.channelFollowers?.[acc.studioId] || []).length;
  acc.followersCount = fCount;
  res.json({ ok: true, studioAccount: sanitizeStudio(acc), studioConfig: db.studioConfig });
});

// =========================================================================
// 4. STORE CATALOG, WALLET DEPOSITS, ORDERS & TOURNAMENTS
// =========================================================================
app.get('/api/store/catalog', (req, res) => {
  res.json({
    ok: true,
    games: (db.games || []).filter((g) => g.active !== false),
    banks: (db.banks || []).filter((b) => b.active !== false),
  });
});

app.post('/api/wallet/deposit', requireAuth, (req, res) => {
  const b = req.body || {};
  const amountMmk = Math.max(0, Number(b.amountMmk || 0));
  const bankName = String(b.bankName || 'KBZPay').trim().slice(0, 48);
  const txId = String(b.txId || '').trim().slice(0, 80);
  if (amountMmk < 1000) return res.status(400).json({ ok: false, error: 'အနည်းဆုံး 1,000 MMK ဖြည့်သွင်းပါ' });
  if (txId.length < 4) return res.status(400).json({ ok: false, error: 'Transaction ID ထည့်ပေးပါ' });
  let slipUrl = '';
  if (b.slipBase64) {
    try { const sv = saveBase64File(b.slipBase64, 'dep', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; }
    catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
  }
  const dep = {
    id: `DEP-${Date.now()}`, userId: req.authUser.userId, userName: req.authUser.name,
    amountMmk, bankName, txId, slipUrl, status: 'PENDING', createdAt: new Date().toISOString(),
  };
  db.deposits.unshift(dep);
  saveDB(db);
  io.emit('admin:updated');
  res.json({ ok: true, deposit: dep });
});

app.get('/api/wallet/history', requireAuth, (req, res) => {
  const uid = req.authUser.userId;
  res.json({
    ok: true,
    walletBalanceMmk: Number(req.authUser.walletBalanceMmk || 0),
    walletHistory: req.authUser.walletHistory || [],
    deposits: (db.deposits || []).filter((d) => d.userId === uid).slice(0, 30),
    orders: (db.orders || []).filter((o) => o.userId === uid).slice(0, 30),
  });
});

app.post('/api/orders', requireAuth, (req, res) => {
  const b = req.body || {};
  const game = (db.games || []).find((g) => g.id === b.gameId);
  const pkg = game?.packages?.find((p) => p.id === b.packageId);
  if (!game || !pkg) return res.status(404).json({ ok: false, error: 'Package မတွေ့ပါ' });
  const playerId = String(b.playerId || '').trim().slice(0, 64);
  if (!playerId) return res.status(400).json({ ok: false, error: 'Game ID / Account ID ထည့်ပေးပါ' });

  const payMethod = b.paymentMethod === 'bank' ? 'bank' : 'wallet';
  let status = 'PENDING';
  let slipUrl = '';
  if (payMethod === 'wallet') {
    const bal = Number(req.authUser.walletBalanceMmk || 0);
    if (bal < pkg.priceMmk) return res.status(400).json({ ok: false, error: `Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${bal.toLocaleString()} MMK)` });
    req.authUser.walletBalanceMmk = bal - pkg.priceMmk;
    req.authUser.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: pkg.priceMmk, balanceAfter: req.authUser.walletBalanceMmk, note: `Order: ${game.name} — ${pkg.title}`, createdAt: new Date().toISOString() });
    status = 'PAID_WALLET';
  } else {
    if (!b.txId || String(b.txId).trim().length < 4) return res.status(400).json({ ok: false, error: 'Transaction ID ထည့်ပေးပါ' });
    if (b.slipBase64) {
      try { const sv = saveBase64File(b.slipBase64, 'ord', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; }
      catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
    }
  }
  const order = {
    id: `ORD-${Date.now()}`, userId: req.authUser.userId, userName: req.authUser.name,
    gameId: game.id, gameName: game.name, packageId: pkg.id, packageTitle: pkg.title,
    priceMmk: pkg.priceMmk, playerId, serverId: String(b.serverId || '').trim().slice(0, 32),
    paymentMethod: payMethod, bankName: String(b.bankName || '').trim(), txId: String(b.txId || '').trim(),
    slipUrl, status, createdAt: new Date().toISOString(),
  };
  db.orders.unshift(order);
  saveDB(db);
  io.emit('admin:updated');
  res.json({ ok: true, order, walletBalanceMmk: Number(req.authUser.walletBalanceMmk || 0) });
});

app.get('/api/tournaments', (req, res) => {
  res.json({
    ok: true,
    tournaments: db.tournaments || [],
    liveTournamentRooms: (db.liveRooms || []).filter((r) => r.isLive && r.kind === 'tournament'),
  });
});

app.post('/api/tournaments/:id/register', requireAuth, (req, res) => {
  const trn = (db.tournaments || []).find((t) => t.id === req.params.id);
  if (!trn) return res.status(404).json({ ok: false, error: 'ပြိုင်ပွဲ မတွေ့ပါ' });
  const teamName = String(req.body?.teamName || '').trim().slice(0, 48);
  const captainContact = String(req.body?.captainContact || '').trim().slice(0, 48);
  if (teamName.length < 2) return res.status(400).json({ ok: false, error: 'အသင်းအမည် ထည့်ပါ' });
  const reg = {
    id: `REG-${Date.now()}`, tournamentId: trn.id, tournamentTitle: trn.title,
    userId: req.authUser.userId, userName: req.authUser.name,
    teamName, captainContact, status: 'REGISTERED', createdAt: new Date().toISOString(),
  };
  db.registrations.unshift(reg);
  saveDB(db);
  res.json({ ok: true, registration: reg });
});

// =========================================================================
// 5. LIVE ROOMS, FOLLOW, REPORT, HIGHLIGHTS & DUAL-PAYMENT LIVE GIFTS
// =========================================================================
app.get('/api/live/rooms', (req, res) => {
  const authU = getAuthUser(req);
  const uid = authU ? authU.userId : '';
  const rooms = (db.liveRooms || []).filter((r) => r.isLive).map((r) => ({
    ...r,
    followersCount: (db.channelFollowers?.[r.channelKey] || []).length,
    isFollowing: Boolean(uid && (db.channelFollowers?.[r.channelKey] || []).includes(uid)),
  }));
  res.json({ ok: true, rooms, highlights: db.highlights || [] });
});

app.post('/api/studio/rooms', requireStudio, (req, res) => {
  const sa = req.studioAccount;
  const b = req.body || {};
  let rm = b.id ? (db.liveRooms || []).find((r) => r.id === b.id && r.ownerUserId === sa.studioId) : null;
  const teamALogo = b.teamALogoBase64 ? (saveBase64File(b.teamALogoBase64, 'ta', ['png', 'jpg', 'jpeg', 'webp'])?.url || '/assets/images/team-alpha.svg') : (rm?.teamA?.logo || '/assets/images/team-alpha.svg');
  const teamBLogo = b.teamBLogoBase64 ? (saveBase64File(b.teamBLogoBase64, 'tb', ['png', 'jpg', 'jpeg', 'webp'])?.url || '/assets/images/team-omega.svg') : (rm?.teamB?.logo || '/assets/images/team-omega.svg');
  if (!rm) {
    rm = {
      id: `RM-${Date.now()}`,
      ownerUserId: sa.studioId,
      channelKey: sa.studioId,
      channelName: sa.channelName,
      channelAvatar: sa.avatar || '/assets/images/studio-logo.png?v=460',
      isVerified: Boolean(sa.studioVerified),
      isLive: true,
      webrtcActive: true,
      likes: 0,
      viewers: 0,
      comments: [],
      pinnedComment: null,
      mutedUserIds: [],
      bannedUserIds: [],
      createdAt: new Date().toISOString(),
    };
    db.liveRooms.unshift(rm);
  }
  rm.kind = b.kind === 'tournament' ? 'tournament' : 'regular';
  rm.aspectMode = b.aspectMode === 'portrait' ? 'portrait' : 'landscape';
  rm.title = String(b.title || rm.title || `${sa.channelName} Live`).trim().slice(0, 90);
  rm.game = String(b.game || rm.game || 'MLBB').trim().slice(0, 48);
  rm.liveTicker = String(b.liveTicker ?? rm.liveTicker ?? '').trim().slice(0, 180);
  rm.winnerSide = ['A', 'B', ''].includes(b.winnerSide) ? b.winnerSide : (rm.winnerSide || '');
  rm.teamA = { name: String(b.teamAName || rm.teamA?.name || 'TEAM ALPHA').slice(0, 32), score: Number(b.teamAScore ?? rm.teamA?.score ?? 0), logo: teamALogo };
  rm.teamB = { name: String(b.teamBName || rm.teamB?.name || 'TEAM OMEGA').slice(0, 32), score: Number(b.teamBScore ?? rm.teamB?.score ?? 0), logo: teamBLogo };
  rm.externalUrl = String(b.externalUrl || rm.externalUrl || '').trim();
  rm.isLive = true;
  saveDB(db);
  io.emit('live:rooms-updated', { rooms: db.liveRooms.filter((r) => r.isLive) });
  res.json({ ok: true, room: rm });
});

app.post('/api/studio/highlights', requireStudio, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || 'Live Highlight').trim().slice(0, 90);
  let videoUrl = String(b.videoUrl || '').trim();
  if (!videoUrl && b.videoBase64) {
    try { const sv = saveBase64File(b.videoBase64, 'hl', ['webm', 'mp4']); if (sv) videoUrl = sv.url; }
    catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
  }
  if (!videoUrl) return res.status(400).json({ ok: false, error: 'Highlight ဗီဒီယို မတွေ့ပါ' });
  const hl = { id: `HL-${Date.now()}`, title, game: String(b.game || 'Gaming').slice(0, 40), channelName: req.studioAccount.channelName, videoUrl, createdAt: new Date().toISOString() };
  db.highlights.unshift(hl);
  saveDB(db);
  res.json({ ok: true, highlight: hl });
});

app.post('/api/live/follow', requireAuth, (req, res) => {
  const channelKey = String(req.body?.channelKey || '').trim();
  if (!channelKey) return res.status(400).json({ ok: false, error: 'Channel not found' });
  const uid = req.authUser.userId;
  db.channelFollowers = db.channelFollowers || {};
  db.channelFollowers[channelKey] = Array.isArray(db.channelFollowers[channelKey]) ? db.channelFollowers[channelKey] : [];
  const idx = db.channelFollowers[channelKey].indexOf(uid);
  const following = idx < 0;
  if (following) db.channelFollowers[channelKey].push(uid);
  else db.channelFollowers[channelKey].splice(idx, 1);
  const count = db.channelFollowers[channelKey].length;
  const stAcc = (db.studioAccounts || []).find((a) => a.studioId === channelKey);
  if (stAcc) stAcc.followersCount = count;
  saveDB(db);
  io.emit('live:followers-updated', { channelKey, count });
  res.json({ ok: true, channelKey, following, count });
});

app.post('/api/live/report', (req, res) => {
  const u = getAuthUser(req);
  const b = req.body || {};
  const rep = {
    id: `REP-${Date.now()}`,
    roomId: String(b.roomId || ''),
    roomTitle: String(b.roomTitle || 'Live Room').slice(0, 90),
    reason: String(b.reason || 'စည်းကမ်းချိုးဖောက်မှု').slice(0, 220),
    reporterId: u?.userId || 'guest',
    reporterName: u?.name || 'Viewer',
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
  db.liveReports.unshift(rep);
  saveDB(db);
  addLog('WARN', `Live Report: ${rep.roomTitle} — ${rep.reason}`);
  io.emit('admin:updated');
  res.json({ ok: true, report: rep });
});

app.get('/api/gifts/catalog', (req, res) => {
  res.json({
    ok: true,
    gifts: (db.giftCatalog || []).filter((g) => g.active !== false),
    banks: (db.banks || []).filter((b) => b.active !== false),
  });
});

app.post('/api/live/gift', requireAuth, (req, res) => {
  const u = req.authUser;
  const b = req.body || {};
  const roomId = String(b.roomId || '').trim();
  const gift = (db.giftCatalog || []).find((g) => g.id === String(b.giftId || 'heart_free') && g.active !== false);
  if (!gift) return res.status(404).json({ ok: false, error: 'လက်ဆောင် မတွေ့ပါ' });
  const rm = (db.liveRooms || []).find((r) => r.id === roomId) || { id: roomId || 'general', title: 'TIVO Live', channelName: 'Creator', ownerUserId: '' };
  const message = String(b.message || '').trim().slice(0, 140);
  const paymentMethod = b.paymentMethod === 'bank' ? 'bank' : 'wallet';
  const cost = Number(gift.priceMmk || 0);

  if (cost === 0 || paymentMethod === 'wallet') {
    if (cost > 0) {
      const bal = Number(u.walletBalanceMmk || 0);
      if (bal < cost) return res.status(400).json({ ok: false, error: `TIVO Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${bal.toLocaleString()} MMK)` });
      u.walletBalanceMmk = bal - cost;
      u.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: cost, balanceAfter: u.walletBalanceMmk, note: `Live Gift: ${gift.name} → ${rm.channelName}`, createdAt: new Date().toISOString() });
      const sa = (db.studioAccounts || []).find((a) => a.studioId === rm.ownerUserId);
      if (sa) {
        sa.giftEarningsMmk = Number(sa.giftEarningsMmk || 0) + cost;
        const linkedU = sa.linkedTivoUserId ? (db.users || []).find((x) => x.userId === sa.linkedTivoUserId) : null;
        if (linkedU && linkedU.userId !== u.userId) linkedU.walletBalanceMmk = Number(linkedU.walletBalanceMmk || 0) + cost;
      }
    }
    const ev = {
      id: `GFT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      roomId: rm.id, senderId: u.userId, senderName: u.name, senderAvatar: u.avatar,
      giftId: gift.id, giftName: gift.name, giftLabel: gift.label, amountMmk: cost,
      paymentMethod: cost === 0 ? 'free' : 'wallet', color: gift.color, message,
      createdAt: new Date().toISOString(),
    };
    db.giftLedger.unshift(ev);
    db.giftLedger = db.giftLedger.slice(0, 300);
    saveDB(db);
    io.to(`room:${rm.id}`).emit('live:room-gift', ev);
    io.emit(`studio:room-gift:${rm.ownerUserId}`, ev);
    return res.json({ ok: true, mode: 'instant', gift: ev, walletBalanceMmk: Number(u.walletBalanceMmk || 0) });
  }

  const txId = String(b.txId || '').trim().slice(0, 80);
  if (txId.length < 4) return res.status(400).json({ ok: false, error: 'ငွေလွှဲ Transaction ID ထည့်ပေးပါ' });
  let slipUrl = '';
  if (b.slipBase64) {
    try { const sv = saveBase64File(b.slipBase64, 'gslip', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; }
    catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
  }
  const order = {
    id: `GORD-${Date.now()}`, status: 'PENDING', roomId: rm.id, roomTitle: rm.title, ownerUserId: rm.ownerUserId,
    senderId: u.userId, senderName: u.name, senderAvatar: u.avatar,
    giftId: gift.id, giftName: gift.name, giftLabel: gift.label, amountMmk: cost, color: gift.color,
    message, bankName: String(b.bankName || 'KBZPay').slice(0, 48), txId, slipUrl, createdAt: new Date().toISOString(),
  };
  db.giftOrders.unshift(order);
  saveDB(db);
  io.emit('admin:updated');
  res.json({ ok: true, mode: 'pending_bank', order, message: 'ဘဏ်ငွေလွှဲ လက်ဆောင်တင်သွင်းပြီးပါပြီ — Admin အတည်ပြုပြီးသည်နှင့် Live စခရင်ပေါ် တိုက်ရိုက်ပေါ်ပါမည်။' });
});

// =========================================================================
// 6. GOOGLE-ADS-STYLE PLATFORM-ISOLATED ADS
// =========================================================================
app.get('/api/ads', (req, res) => {
  const platform = req.query.platform === 'studio' ? 'studio' : 'shop';
  const surface = req.query.surface === 'app' ? 'app' : 'web';
  const placement = String(req.query.placement || 'all').toLowerCase();
  const cfg = db.adSettings || { enabled: true, dailyLimit: 2 };
  let items = [];
  if (cfg.enabled !== false) {
    items = (db.ads || []).filter((a) => {
      if (!a || a.active === false) return false;
      const pOk = a.platform === 'both' || a.platform === platform;
      const sOk = a.surface === 'both' || a.surface === surface;
      const plOk = placement === 'all' || a.placement === 'all' || a.placement === placement;
      // Strict platform & surface download separation!
      if (platform === 'shop' && a.fileUrl === '/api/studio-apk') return false;
      if (platform === 'studio' && a.fileUrl === '/api/app-apk') return false;
      if (cfg.hideSelfDownloadInNativeApp !== false && surface === 'app') {
        if (platform === 'shop' && a.fileUrl === '/api/app-apk') return false;
        if (platform === 'studio' && a.fileUrl === '/api/studio-apk') return false;
      }
      return pOk && sOk && plOk;
    });
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, adSettings: cfg, ads: items });
});

app.post('/api/ads/:id/track', (req, res) => {
  const ad = (db.ads || []).find((x) => x.id === req.params.id);
  if (!ad) return res.status(404).json({ ok: false });
  const k = req.body?.event === 'click' ? 'clicks' : 'impressions';
  ad[k] = Number(ad[k] || 0) + 1;
  if ((ad.impressions + ad.clicks) % 3 === 0) saveDB(db);
  res.json({ ok: true });
});

// =========================================================================
// 7. ZERO-ID HIGH-SECURITY BLUE MARK VERIFICATION (NO NRC/ID UPLOADS!)
// =========================================================================
app.get('/api/bluemark/status', (req, res) => {
  const sa = getAuthStudio(req);
  const u = getAuthUser(req);
  const actorId = sa?.studioId || u?.userId || '';
  if (!actorId) return res.status(401).json({ ok: false, error: 'Login required' });
  const apps = (db.blueMarkQueue || []).filter((a) => a.actorId === actorId).slice(0, 5);
  res.json({ ok: true, actorId, actorType: sa ? 'studio' : 'user', verified: Boolean(sa ? sa.studioVerified : u?.verified), applications: apps });
});

app.post('/api/bluemark/apply', (req, res) => {
  const sa = getAuthStudio(req);
  const u = getAuthUser(req);
  if (!sa && !u) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ပြီးမှ လျှောက်ထားနိုင်ပါသည်' });
  const b = req.body || {};
  if (b.nrcImage || b.idCardImage || b.passportImage || b.documentBase64) {
    return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင်/အထောက်အထားပုံ တင်ရန် လုံးဝမလိုပါ (Zero-ID Verification)' });
  }
  const actorId = sa?.studioId || u.userId;
  const actorType = sa ? 'studio' : 'user';
  const channelName = String(b.channelName || sa?.channelName || u?.name || '').trim().slice(0, 60);
  const handle = String(b.handle || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 28);
  const socialProofUrl = String(b.socialProofUrl || '').trim().slice(0, 220);
  const contactEmail = String(b.contactEmail || sa?.email || u?.email || '').trim().toLowerCase();
  const contactPhone = String(b.contactPhone || sa?.phone || u?.phone || '').trim().slice(0, 32);
  if (channelName.length < 2) return res.status(400).json({ ok: false, error: 'အမည်/Channel အမည် ထည့်ပါ' });
  if (handle.length < 3) return res.status(400).json({ ok: false, error: 'Handle (@username) အနည်းဆုံး ၃ လုံး ထည့်ပါ' });
  if (!b.pledgeAccepted) return res.status(400).json({ ok: false, error: 'လုံခြုံရေး စည်းကမ်းချက်ကို သဘောတူရန် အမှန်ခြစ်ပါ' });
  if ((db.blueMarkQueue || []).some((a) => a.actorId === actorId && a.status === 'PENDING')) {
    return res.status(409).json({ ok: false, error: 'စိစစ်နေဆဲ လျှောက်လွှာတစ်ခု ရှိနေပါသည်' });
  }
  if ((db.blueMarkQueue || []).some((a) => a.handle === handle && a.actorId !== actorId && String(a.status).startsWith('APPROVED'))) {
    return res.status(409).json({ ok: false, error: `@${handle} ကို အခြားအကောင့်က သုံးပြီးသားဖြစ်ပါသည်` });
  }

  const ip = extractClientIp(req);
  const deviceHash = crypto.createHash('sha256').update(`${b.deviceSeed || req.headers['user-agent'] || ''}|${ip}`).digest('hex').slice(0, 16);
  const createdMs = Date.parse((sa || u).createdAt || '') || Date.now();
  const ageDays = Math.max(0, Math.floor((Date.now() - createdMs) / 86400000));

  let score = 0;
  const signals = [];
  if (ageDays < 1) { score += 30; signals.push('New account (<24h)'); }
  else if (ageDays < 7) { score += 15; signals.push(`Young account (${ageDays}d)`); }
  else signals.push(`Account age: ${ageDays}d`);
  if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|instagram\.com|x\.com|t\.me)\//i.test(socialProofUrl)) {
    score += 22; signals.push('External/unrecognized social URL');
  } else signals.push('Official social link verified format');
  if (!contactEmail.includes('@')) { score += 18; signals.push('Missing email'); }
  if (contactPhone.replace(/\D/g, '').length < 7) { score += 10; signals.push('Missing phone'); }
  const dupDev = (db.blueMarkQueue || []).filter((a) => a.deviceHash === deviceHash && Date.now() - Date.parse(a.createdAt) < 7 * 86400000).length;
  if (dupDev > 0) { score += 25; signals.push(`Repeated device (${dupDev} apps)`); }
  score = Math.min(100, score);
  const riskLevel = score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';

  const entry = {
    id: `BM-${Date.now()}`, actorId, actorType, channelName, handle,
    category: String(b.category || 'Creator').slice(0, 40),
    socialProofUrl, contactEmail, contactPhone, note: String(b.note || '').slice(0, 240),
    deviceHash, ip, riskScore: score, riskLevel, securitySignals: signals,
    status: 'PENDING', adminNote: '', createdAt: new Date().toISOString(),
  };
  db.blueMarkQueue.unshift(entry);
  saveDB(db);
  addLog('INFO', `Zero-ID Blue Mark applied: ${channelName} (@${handle}) Risk=${riskLevel}(${score})`);
  io.emit('admin:updated');
  res.json({ ok: true, application: entry });
});

// =========================================================================
// 8. ADMIN COMMAND CENTER APIS (ZERO AUTO-LOGIN, FULL SHOP + STUDIO CONTROL)
// =========================================================================
app.post('/api/admin/login', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (!pin || pin !== ADMIN_PIN) return res.status(401).json({ ok: false, error: 'Admin PIN မမှန်ကန်ပါ' });
  addLog('INFO', `Admin session unlocked from ${extractClientIp(req)}`);
  saveDB(db);
  res.json({ ok: true, version: APP_VERSION });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    version: APP_VERSION,
    stats: {
      users: (db.users || []).length,
      studios: (db.studioAccounts || []).length,
      activeLives: (db.liveRooms || []).filter((r) => r.isLive).length,
      pendingDeposits: (db.deposits || []).filter((d) => d.status === 'PENDING').length,
      pendingOrders: (db.orders || []).filter((o) => o.status === 'PENDING' || o.status === 'PAID_WALLET').length,
      pendingBlueMarks: (db.blueMarkQueue || []).filter((b) => b.status === 'PENDING').length,
      pendingGiftOrders: (db.giftOrders || []).filter((g) => g.status === 'PENDING').length,
    },
    users: (db.users || []).map(sanitizeUser),
    studioAccounts: (db.studioAccounts || []).map(sanitizeStudio),
    deposits: db.deposits || [],
    orders: db.orders || [],
    games: db.games || [],
    banks: db.banks || [],
    tournaments: db.tournaments || [],
    registrations: db.registrations || [],
    liveRooms: db.liveRooms || [],
    liveReports: db.liveReports || [],
    highlights: db.highlights || [],
    studioConfig: db.studioConfig,
    adSettings: db.adSettings,
    ads: db.ads || [],
    geoRules: db.geoRules,
    blueMarkQueue: db.blueMarkQueue || [],
    giftCatalog: db.giftCatalog || [],
    giftOrders: db.giftOrders || [],
    giftLedger: (db.giftLedger || []).slice(0, 60),
    appUpdate: db.appUpdate,
    studioUpdate: db.studioUpdate,
    logs: (db.logs || []).slice(0, 60),
  });
});

app.post('/api/admin/upload', requireAdmin, (req, res) => {
  try {
    const sv = saveBase64File(req.body?.dataUrl, req.body?.prefix || 'adm');
    if (!sv) return res.status(400).json({ ok: false, error: 'Invalid upload file' });
    res.json({ ok: true, ...sv });
  } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});

app.post('/api/admin/users/:userId/action', requireAdmin, (req, res) => {
  const u = (db.users || []).find((x) => x.userId === req.params.userId);
  if (!u) return res.status(404).json({ ok: false, error: 'User not found' });
  const { action, amountMmk, reason } = req.body || {};
  if (action === 'ban') { u.banned = true; u.banReason = String(reason || 'Admin banned'); }
  else if (action === 'unban') { u.banned = false; u.banReason = ''; }
  else if (action === 'wallet') {
    const delta = Number(amountMmk || 0);
    u.walletBalanceMmk = Math.max(0, Number(u.walletBalanceMmk || 0) + delta);
    u.walletHistory.unshift({ id: `wh-${Date.now()}`, type: delta >= 0 ? 'CREDIT' : 'DEBIT', amountMmk: Math.abs(delta), balanceAfter: u.walletBalanceMmk, note: `Admin Adjustment (${reason || 'Manual'})`, createdAt: new Date().toISOString() });
  } else if (action === 'verify') { u.verified = !u.verified; }
  saveDB(db);
  res.json({ ok: true, user: sanitizeUser(u) });
});

app.post('/api/admin/studio-accounts/:studioId/action', requireAdmin, (req, res) => {
  const a = (db.studioAccounts || []).find((x) => x.studioId === req.params.studioId);
  if (!a) return res.status(404).json({ ok: false, error: 'Studio account not found' });
  const { action, reason } = req.body || {};
  if (action === 'ban') { a.banned = true; a.banReason = String(reason || 'Admin suspended'); }
  else if (action === 'unban') { a.banned = false; a.banReason = ''; }
  else if (action === 'verify') { a.studioVerified = !a.studioVerified; }
  saveDB(db);
  res.json({ ok: true, studioAccount: sanitizeStudio(a) });
});

app.post('/api/admin/deposits/:id/decision', requireAdmin, (req, res) => {
  const dep = (db.deposits || []).find((d) => d.id === req.params.id);
  if (!dep || dep.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Deposit not pending' });
  const approve = req.body?.approve === true;
  dep.status = approve ? 'APPROVED' : 'REJECTED';
  if (approve) {
    const u = (db.users || []).find((x) => x.userId === dep.userId);
    if (u) {
      u.walletBalanceMmk = Number(u.walletBalanceMmk || 0) + Number(dep.amountMmk || 0);
      u.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk: dep.amountMmk, balanceAfter: u.walletBalanceMmk, note: `Deposit Approved (${dep.id})`, createdAt: new Date().toISOString() });
    }
  }
  saveDB(db);
  res.json({ ok: true, deposit: dep });
});

app.post('/api/admin/orders/:id/decision', requireAdmin, (req, res) => {
  const ord = (db.orders || []).find((o) => o.id === req.params.id);
  if (!ord) return res.status(404).json({ ok: false, error: 'Order not found' });
  ord.status = req.body?.approve === true ? 'COMPLETED' : 'REJECTED';
  saveDB(db);
  res.json({ ok: true, order: ord });
});

app.post('/api/admin/studio-config', requireAdmin, (req, res) => {
  const b = req.body || {};
  db.studioConfig = {
    accessMode: ['open', 'closed'].includes(b.accessMode) ? b.accessMode : 'open',
    maxConcurrentLives: Math.max(1, Number(b.maxConcurrentLives || 20)),
    allowUserHighlights: b.allowUserHighlights !== false,
    requireTivoShopAccount: b.requireTivoShopAccount !== false,
  };
  saveDB(db);
  res.json({ ok: true, studioConfig: db.studioConfig });
});

app.post('/api/admin/live/:roomId/stop', requireAdmin, (req, res) => {
  const rm = (db.liveRooms || []).find((r) => r.id === req.params.roomId);
  if (rm) rm.isLive = false;
  saveDB(db);
  io.emit('studio:force-stop', { roomId: req.params.roomId, reason: 'Admin stopped stream' });
  io.emit('live:rooms-updated', { rooms: db.liveRooms.filter((r) => r.isLive) });
  res.json({ ok: true });
});

app.post('/api/admin/ads/settings', requireAdmin, (req, res) => {
  const b = req.body || {};
  db.adSettings = {
    enabled: b.enabled !== false,
    dailyLimit: Math.max(1, Math.min(20, Number(b.dailyLimit || 2))),
    strictPlatformIsolation: b.strictPlatformIsolation !== false,
    hideSelfDownloadInNativeApp: b.hideSelfDownloadInNativeApp !== false,
  };
  saveDB(db);
  res.json({ ok: true, adSettings: db.adSettings });
});

app.post('/api/admin/ads', requireAdmin, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) return res.status(400).json({ ok: false, error: 'ကြော်ငြာခေါင်းစဉ် ထည့်ပါ' });
  const id = b.id || `ad-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const existing = (db.ads || []).find((x) => x.id === id);
  const obj = {
    id,
    platform: ['shop', 'studio', 'both'].includes(b.platform) ? b.platform : 'shop',
    surface: ['web', 'app', 'both'].includes(b.surface) ? b.surface : 'web',
    placement: ['interstitial', 'top_banner', 'bottom_dock', 'all'].includes(b.placement) ? b.placement : 'interstitial',
    active: b.active !== false,
    title: title.slice(0, 80),
    subtitle: String(b.subtitle || '').trim().slice(0, 140),
    promoHeadline: String(b.promoHeadline || '').trim().slice(0, 180),
    mediaType: b.mediaType === 'video' ? 'video' : 'image',
    mediaUrl: String(b.mediaUrl || '/assets/images/og-banner.png?v=460').trim(),
    appIconUrl: String(b.appIconUrl || (b.platform === 'studio' ? '/assets/images/studio-logo.png?v=460' : '/assets/images/tivo-logo.png?v=460')).trim(),
    appRating: String(b.appRating || '4.9').slice(0, 8),
    appCategory: String(b.appCategory || 'App').slice(0, 32),
    appDeveloper: String(b.appDeveloper || 'TIVO Official').slice(0, 48),
    skipSeconds: Math.max(0, Math.min(600, Number(b.skipSeconds ?? 5))),
    ctaLabel: String(b.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ရန်').slice(0, 40),
    ctaUrl: String(b.ctaUrl || '').trim(),
    fileLabel: String(b.fileLabel || 'သွင်းရန်').slice(0, 40),
    fileUrl: String(b.fileUrl || '').trim(),
    fileName: String(b.fileName || '').slice(0, 80),
    impressions: existing ? Number(existing.impressions || 0) : 0,
    clicks: existing ? Number(existing.clicks || 0) : 0,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
  };
  if (existing) Object.assign(existing, obj);
  else db.ads.unshift(obj);
  saveDB(db);
  res.json({ ok: true, ad: obj });
});

app.delete('/api/admin/ads/:id', requireAdmin, (req, res) => {
  db.ads = (db.ads || []).filter((x) => x.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

app.post('/api/admin/geo', requireAdmin, (req, res) => {
  const b = req.body || {};
  const splitClean = (v, upper = false) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\n]+/)).map((x) => (upper ? String(x).trim().toUpperCase() : String(x).trim())).filter(Boolean))];
  db.geoRules = {
    enabled: Boolean(b.enabled),
    mode: b.mode === 'whitelist' ? 'whitelist' : 'blacklist',
    countries: splitClean(b.countries, true),
    regions: splitClean(b.regions, false),
    blockedIps: splitClean(b.blockedIps, false),
    allowlistIps: splitClean(b.allowlistIps, false),
    blockMessageMy: String(b.blockMessageMy || db.geoRules.blockMessageMy).slice(0, 240),
    blockMessageEn: String(b.blockMessageEn || db.geoRules.blockMessageEn).slice(0, 240),
  };
  saveDB(db);
  addLog('WARN', `Geo policy updated: enabled=${db.geoRules.enabled} mode=${db.geoRules.mode} countries=${db.geoRules.countries.join(',')}`);
  res.json({ ok: true, geoRules: db.geoRules });
});

app.get('/api/admin/geo/test', requireAdmin, async (req, res) => {
  const liveGeo = await resolveGeo(req);
  const probe = {
    ip: String(req.query.ip || liveGeo.ip || '').trim(),
    country: String(req.query.country || liveGeo.country || '').trim().toUpperCase(),
    region: String(req.query.region || liveGeo.region || '').trim(),
  };
  res.json({ ok: true, probe, liveGeo, verdict: evaluateGeoRules(probe, db.geoRules) });
});

app.post('/api/admin/bluemark/:id/decision', requireAdmin, (req, res) => {
  const entry = (db.blueMarkQueue || []).find((a) => a.id === req.params.id);
  if (!entry) return res.status(404).json({ ok: false, error: 'Application not found' });
  const dec = String(req.body?.decision || 'REJECTED').toUpperCase();
  entry.status = dec;
  entry.reviewedAt = new Date().toISOString();
  const approved = dec === 'APPROVED_BLUE' || dec === 'APPROVED_CREATOR';
  if (entry.actorType === 'studio') {
    const sa = (db.studioAccounts || []).find((a) => a.studioId === entry.actorId);
    if (sa) sa.studioVerified = approved;
  } else {
    const u = (db.users || []).find((x) => x.userId === entry.actorId);
    if (u) u.verified = approved;
  }
  saveDB(db);
  res.json({ ok: true, entry });
});

app.post('/api/admin/gifts/orders/:id/decision', requireAdmin, (req, res) => {
  const ord = (db.giftOrders || []).find((o) => o.id === req.params.id);
  if (!ord || ord.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Order not pending' });
  const approve = req.body?.approve === true;
  ord.status = approve ? 'APPROVED' : 'REJECTED';
  if (approve) {
    const ev = {
      id: `GFT-${Date.now()}-bank`, roomId: ord.roomId, senderId: ord.senderId, senderName: ord.senderName,
      senderAvatar: ord.senderAvatar, giftId: ord.giftId, giftName: ord.giftName, giftLabel: ord.giftLabel,
      amountMmk: ord.amountMmk, paymentMethod: 'bank', color: ord.color, message: ord.message, createdAt: new Date().toISOString(),
    };
    db.giftLedger.unshift(ev);
    const sa = (db.studioAccounts || []).find((a) => a.studioId === ord.ownerUserId);
    if (sa) sa.giftEarningsMmk = Number(sa.giftEarningsMmk || 0) + Number(ord.amountMmk || 0);
    io.to(`room:${ord.roomId}`).emit('live:room-gift', ev);
    io.emit(`studio:room-gift:${ord.ownerUserId}`, ev);
  }
  saveDB(db);
  res.json({ ok: true, order: ord });
});

app.post('/api/admin/banks', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.accountNumber) return res.status(400).json({ ok: false, error: 'ဘဏ်အမည်နှင့် နံပါတ် ထည့်ပါ' });
  db.banks.unshift({ id: `bk-${Date.now()}`, name: String(b.name).slice(0, 48), accountName: String(b.accountName || '').slice(0, 60), accountNumber: String(b.accountNumber).slice(0, 48), active: true });
  saveDB(db);
  res.json({ ok: true, banks: db.banks });
});

app.delete('/api/admin/banks/:id', requireAdmin, (req, res) => {
  db.banks = (db.banks || []).filter((x) => x.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

app.post('/api/admin/tournaments', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲခေါင်းစဉ် ထည့်ပါ' });
  db.tournaments.unshift({ id: `trn-${Date.now()}`, title: String(b.title).slice(0, 90), game: String(b.game || 'MLBB').slice(0, 32), prizePool: String(b.prizePool || '500,000 MMK').slice(0, 48), maxTeams: Number(b.maxTeams || 16), status: 'OPEN', rules: String(b.rules || '').slice(0, 300), createdAt: new Date().toISOString() });
  saveDB(db);
  res.json({ ok: true, tournaments: db.tournaments });
});

app.post('/api/admin/updates', requireAdmin, (req, res) => {
  const { target, enabled, latestVersion, minSupportedVersion, blockLegacyVersions, title, changelog } = req.body || {};
  const obj = { enabled: Boolean(enabled), latestVersion: String(latestVersion || APP_VERSION), minSupportedVersion: String(minSupportedVersion || ''), blockLegacyVersions: Boolean(blockLegacyVersions), title: String(title || ''), changelog: String(changelog || '') };
  if (target === 'studio') db.studioUpdate = obj;
  else db.appUpdate = obj;
  saveDB(db);
  res.json({ ok: true, appUpdate: db.appUpdate, studioUpdate: db.studioUpdate });
});

app.get('/api/admin/backup', requireAdmin, (req, res) => {
  res.setHeader('Content-Disposition', `attachment; filename="tivo-backup-v46.0-${Date.now()}.json"`);
  res.json(db);
});

// =========================================================================
// 9. REAL-TIME SOCKET.IO (GEO GUARD, WEBRTC, DUAL-PHONE LINK, CHAT & MOD)
// =========================================================================
const roomHosts = new Map();
const pairHosts = new Map();

io.use(async (socket, next) => {
  try {
    if (db.geoRules?.enabled) {
      const geo = await resolveGeo(socket);
      const verdict = evaluateGeoRules(geo, db.geoRules);
      if (verdict.blocked) return next(new Error(`GEO_BLOCKED: ${verdict.reason}`));
    }
  } catch (_) {}
  next();
});

io.use(async (socket, next) => { try { const v = await v46Engine.checkSocketGeo(socket); if (v && v.blocked) return next(new Error('GEO_BLOCKED: ' + v.reason)); } catch (_) {} next(); });
io.on('connection', (socket) => {
  socket.on('studio:broadcast-start', ({ roomId, studioToken } = {}, ack) => {
    const sa = studioToken ? getAuthStudio({ headers: { authorization: `Bearer ${studioToken}` } }) : null;
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!sa || !rm || rm.ownerUserId !== sa.studioId) return ack && ack({ ok: false, error: 'Unauthorized' });
    rm.isLive = true;
    rm.webrtcActive = true;
    roomHosts.set(roomId, socket.id);
    socket.join(`room:${roomId}`);
    socket.data.hostRoomId = roomId;
    saveDB(db);

    // Notify channel followers
    const followers = db.channelFollowers?.[rm.channelKey] || [];
    followers.forEach((fuid) => {
      const fu = (db.users || []).find((x) => x.userId === fuid);
      if (fu) {
        fu.inbox = Array.isArray(fu.inbox) ? fu.inbox : [];
        fu.inbox.unshift({ id: `ln-${Date.now()}`, title: `${rm.channelName} Live စတင်နေပါပြီ`, body: rm.title, url: '/live.html', read: false, createdAt: new Date().toISOString() });
        fu.inbox = fu.inbox.slice(0, 30);
      }
    });
    io.emit('live:channel-started', { roomId: rm.id, channelName: rm.channelName, title: rm.title, followerUserIds: followers });
    io.emit('live:rooms-updated', { rooms: db.liveRooms.filter((r) => r.isLive) });
    io.emit('live:webrtc-host-ready', { roomId });
    if (ack) ack({ ok: true, room: rm });
  });

  socket.on('studio:broadcast-stop', ({ roomId } = {}, ack) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (rm) { rm.isLive = false; rm.webrtcActive = false; }
    roomHosts.delete(roomId);
    saveDB(db);
    io.emit('live:rooms-updated', { rooms: db.liveRooms.filter((r) => r.isLive) });
    if (ack) ack({ ok: true });
  });

  socket.on('live:room-join', ({ roomId } = {}) => {
    if (!roomId) return;
    socket.join(`room:${roomId}`);
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (rm) {
      const count = io.sockets.adapter.rooms.get(`room:${roomId}`)?.size || 1;
      rm.viewers = Math.max(0, count - (roomHosts.has(roomId) ? 1 : 0));
      io.to(`room:${roomId}`).emit('live:room-stats', { roomId, viewers: rm.viewers, likes: rm.likes || 0 });
      socket.emit('live:room-history', { roomId, comments: (rm.comments || []).slice(-60), pinnedComment: rm.pinnedComment || null });
    }
    const hostSid = roomHosts.get(roomId);
    if (hostSid && hostSid !== socket.id) {
      io.to(hostSid).emit('studio:viewer-joined', { roomId, viewerSocketId: socket.id });
    }
  });

  socket.on('live:webrtc-signal', ({ targetSocketId, roomId, signal } = {}) => {
    if (!targetSocketId || !signal) return;
    io.to(targetSocketId).emit('live:webrtc-signal', { fromSocketId: socket.id, roomId, signal });
  });

  socket.on('live:room-react', ({ roomId } = {}) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm) return;
    rm.likes = Number(rm.likes || 0) + 1;
    io.to(`room:${roomId}`).emit('live:room-stats', { roomId, viewers: rm.viewers || 0, likes: rm.likes });
  });

  socket.on('live:room-comment', ({ roomId, token, studioToken, text } = {}, ack) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const clean = String(text || '').trim().slice(0, 260);
    if (!rm || !clean) return ack && ack({ ok: false });
    const sa = studioToken ? getAuthStudio({ headers: { authorization: `Bearer ${studioToken}` } }) : null;
    const u = sa ? null : (token ? getAuthUser({ headers: { authorization: `Bearer ${token}` } }) : null);
    const isHost = Boolean(sa && rm.ownerUserId === sa.studioId);
    const uid = sa?.studioId || u?.userId || 'guest';
    if (!isHost && uid !== 'guest') {
      if ((rm.bannedUserIds || []).includes(uid)) return ack && ack({ ok: false, error: 'ဤ Live ခန်းမှ Ban ခံထားရပါသည်' });
      if ((rm.mutedUserIds || []).includes(uid)) return ack && ack({ ok: false, error: 'Host မှ မှတ်ချက်ပိတ် (Mute) ထားပါသည်' });
    }
    const cm = {
      id: `CM-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      roomId, userId: uid,
      name: sa ? sa.channelName : (u ? u.name : 'Viewer'),
      avatar: sa ? sa.avatar : (u ? u.avatar : '/assets/images/tivo-logo.png?v=460'),
      verified: Boolean(sa ? sa.studioVerified : u?.verified),
      isHost, text: clean, createdAt: new Date().toISOString(),
    };
    rm.comments = Array.isArray(rm.comments) ? rm.comments : [];
    rm.comments.push(cm);
    if (rm.comments.length > 120) rm.comments = rm.comments.slice(-120);
    io.to(`room:${roomId}`).emit('live:room-new-comment', cm);
    if (ack) ack({ ok: true, comment: cm });
  });

  socket.on('live:room-mod', ({ roomId, targetUserId, action, studioToken } = {}, ack) => {
    const sa = studioToken ? getAuthStudio({ headers: { authorization: `Bearer ${studioToken}` } }) : null;
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!sa || !rm || rm.ownerUserId !== sa.studioId || !targetUserId) return ack && ack({ ok: false, error: 'Unauthorized' });
    rm.mutedUserIds = Array.isArray(rm.mutedUserIds) ? rm.mutedUserIds : [];
    rm.bannedUserIds = Array.isArray(rm.bannedUserIds) ? rm.bannedUserIds : [];
    if (action === 'mute' && !rm.mutedUserIds.includes(targetUserId)) rm.mutedUserIds.push(targetUserId);
    if (action === 'unmute') rm.mutedUserIds = rm.mutedUserIds.filter((x) => x !== targetUserId);
    if (action === 'ban' || action === 'kick') {
      if (!rm.bannedUserIds.includes(targetUserId)) rm.bannedUserIds.push(targetUserId);
      io.to(`room:${roomId}`).emit('live:viewer-kicked', { roomId, targetUserId, reason: 'Host မှ ဤ Live ခန်းမှ ထုတ်ပယ်လိုက်ပါသည်' });
    }
    if (action === 'unban') rm.bannedUserIds = rm.bannedUserIds.filter((x) => x !== targetUserId);
    saveDB(db);
    if (ack) ack({ ok: true });
  });

  socket.on('live:room-pin-comment', ({ roomId, commentId, studioToken } = {}) => {
    const sa = studioToken ? getAuthStudio({ headers: { authorization: `Bearer ${studioToken}` } }) : null;
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!sa || !rm || rm.ownerUserId !== sa.studioId) return;
    rm.pinnedComment = commentId ? (rm.comments || []).find((c) => c.id === commentId) || null : null;
    io.to(`room:${roomId}`).emit('live:room-pinned', { roomId, pinnedComment: rm.pinnedComment });
  });

  // Dual-Phone Link Signaling
  socket.on('studio:pair-host', ({ pairCode } = {}) => { if (pairCode) pairHosts.set(String(pairCode), socket.id); });
  socket.on('studio:pair-join', ({ pairCode, label } = {}, ack) => {
    const hostSid = pairHosts.get(String(pairCode || ''));
    if (!hostSid) return ack && ack({ ok: false, error: 'Pair Code မတွေ့ပါ' });
    io.to(hostSid).emit('studio:pair-guest-joined', { guestSocketId: socket.id, label: label || 'Phone 2' });
    if (ack) ack({ ok: true, hostSocketId: hostSid });
  });
  socket.on('studio:pair-signal', ({ targetSocketId, signal } = {}) => {
    if (targetSocketId && signal) io.to(targetSocketId).emit('studio:pair-signal', { fromSocketId: socket.id, signal });
  });

  socket.on('disconnect', () => {
    const rid = socket.data.hostRoomId;
    if (rid && roomHosts.get(rid) === socket.id) {
      roomHosts.delete(rid);
      const rm = (db.liveRooms || []).find((r) => r.id === rid);
      if (rm) { rm.isLive = false; rm.webrtcActive = false; saveDB(db); }
      io.emit('live:rooms-updated', { rooms: db.liveRooms.filter((r) => r.isLive) });
    }
  });
});

// Clean HTML routes
app.get('/admin', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));
app.get('/studio', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'studio.html')));
app.get('/live', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'live.html')));


v46Engine.mountV46Routes(app, io, {
  requireAdmin: typeof requireAdmin === 'function' ? requireAdmin : undefined,
  getDb: () => (typeof db !== 'undefined' ? db : {}),
  saveDB: () => (typeof saveDB === 'function' ? saveDB() : null),
  getAuthUser: (req) => (typeof getAuthUser === 'function' ? getAuthUser(req) : null),
  getAuthStudioAccount: (req) => (typeof getAuthStudioAccount === 'function' ? getAuthStudioAccount(req) : null),
});

server.listen(PORT, () => {
  console.log(`TIVO SHOP, TIVO STUDIO & ADMIN v${APP_VERSION} running on http://localhost:${PORT}`);
});
