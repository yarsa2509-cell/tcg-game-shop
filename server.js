const v52Engine = require('./services/v52Engine');
require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');

const dbStore = require('./services/dbStore');
const { analyzePaymentSubmission } = require('./services/paymentVerifier');
const { deliverTopUpOrder } = require('./services/topupSupplier');
const groqAi = require('./services/groqAi');
const { generateSupportReply, testGroqConnection } = groqAi;
const pushService = require('./services/pushService');
const liveStatusMonitor = require('./services/liveStatusMonitor');
const multistreamRelay = require('./services/multistreamRelay');
const { syncAllOfficialAssets, loadManifest, loadMlbbHeroCatalog, saveManifest, downloadImageToFile, OFFICIAL_ITEMS } = require('./scripts/sync-official-assets');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, maxHttpBufferSize: 15 * 1024 * 1024 });

const APP_VERSION = '65.0.0';
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || '25092026';
const STARTED_AT = Date.now();
const SESSION_DAYS = 90;

app.use(cors());
app.use(express.json({ limit: '65mb' }));
app.use(v52Engine.geoBlockMiddleware());

// Admin-Gated Manual Update Approval active

// === V481_RELIABLE_APK_STREAM ===
async function streamOfficialApk(res, fileName, localRelPaths, fallbackUrls) {
  try {
    for (const rel of localRelPaths) {
      const full = path.join(__dirname, rel);
      if (fs.existsSync(full)) {
        const st = fs.statSync(full);
        if (st.size > 300 * 1024) {
          res.setHeader('Content-Type', 'application/vnd.android.package-archive');
          res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
          res.setHeader('Content-Length', String(st.size));
          res.setHeader('Cache-Control', 'no-store');
          return fs.createReadStream(full).pipe(res);
        }
      }
    }
    for (const url of fallbackUrls) {
      try {
        const r = await fetch(url, { redirect: 'follow' });
        if (r.ok && r.body) {
          const len = r.headers.get('content-length');
          res.setHeader('Content-Type', 'application/vnd.android.package-archive');
          res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
          if (len) res.setHeader('Content-Length', len);
          res.setHeader('Cache-Control', 'no-store');
          const { Readable } = require('stream');
          return Readable.fromWeb(r.body).pipe(res);
        }
      } catch (_) {}
    }
    return res.redirect(302, fallbackUrls[0]);
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'APK download failed: ' + e.message });
  }
}
app.get('/api/v48/download-studio-apk', (req, res) => streamOfficialApk(
  res, 'TIVO-STUDIO.apk',
  ['public/downloads/TIVO-STUDIO.apk', 'TIVO-STUDIO.apk'],
  [
    process.env.STUDIO_APK_URL || 'https://github.com/yarsa2509-cell/tcg-game-shop/releases/download/latest-apk/TIVO-STUDIO.apk',
    'https://github.com/yarsa2509-cell/tcg-game-shop/releases/latest/download/TIVO-STUDIO.apk'
  ]
));
app.get('/api/v48/download-shop-apk', (req, res) => streamOfficialApk(
  res, 'TIVO-SHOP.apk',
  ['public/downloads/TIVO-SHOP.apk', 'TIVO-SHOP.apk'],
  [
    process.env.SHOP_APK_URL || 'https://github.com/yarsa2509-cell/tcg-game-shop/releases/download/latest-apk/TIVO-SHOP.apk',
    'https://github.com/yarsa2509-cell/tcg-game-shop/releases/latest/download/TIVO-SHOP.apk'
  ]
));
// Built-in Zero-Dependency Gzip Compression for Blazing Fast Mobile Loading
app.use((req, res, next) => {
  const ae = String(req.headers['accept-encoding'] || '');
  if (!ae.includes('gzip') || req.path.startsWith('/socket.io/')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const str = JSON.stringify(body);
      if (str.length < 1024) return origJson(body);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      return res.send(zlib.gzipSync(Buffer.from(str)));
    } catch (_) { return origJson(body); }
  };
  next();
});

// Official Google Chrome Search Engine SEO Endpoints (/robots.txt & /sitemap.xml)
app.get('/robots.txt', (req, res) => {
  const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin.html\nDisallow: /api/admin/\n\nSitemap: ${origin}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.get('host')}`;
  const today = new Date().toISOString().slice(0, 10);
  const pages = [
    ['/', '1.0', 'daily'],
    ['/wallet.html', '0.9', 'daily'],
    ['/arena.html', '0.95', 'hourly'],
    ['/live.html', '0.9', 'hourly'],
    ['/studio.html', '0.98', 'daily'],
    ['/studio', '0.95', 'daily'],
    ['/profile.html', '0.7', 'weekly'],
    ['/support.html', '0.8', 'weekly'],
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    pages.map(([p, prio, freq]) => `  <url><loc>${origin}${p}</loc><lastmod>${today}</lastmod><changefreq>${freq}</changefreq><priority>${prio}</priority></url>`).join('\n') +
    `\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});


// Android Play Store Digital Asset Links Verification
app.get('/.well-known/assetlinks.json', (req, res) => {
  const sha = String(process.env.ANDROID_SHA256_FINGERPRINT || '').trim();
  const list = sha ? [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: 'com.tivogamingshop.app', sha256_cert_fingerprints: [sha] },
  }] : [];
  res.setHeader('Content-Type', 'application/json');
  res.json(list);
});


// =========================================================================
// v36.0 GLOBAL WORLDWIDE COUNTRY ACCESS (195+ COUNTRIES) & ADMIN COUNTRY BAN
// =========================================================================
const _ipCountryCache = new Map();

function getCountryPolicy() {
  db.countryPolicy = {
    enabled: false,
    mode: 'allow_all_except_banned',
    scope: 'both', // 'both' | 'user' | 'studio'
    bannedCountries: [],
    blockMessage: 'TIVO Service is currently unavailable in your country/region.',
    ...(db.countryPolicy || {}),
  };
  if (!Array.isArray(db.countryPolicy.bannedCountries)) db.countryPolicy.bannedCountries = [];
  db.countryPolicy.bannedCountries = [...new Set(db.countryPolicy.bannedCountries.map((c) => String(c || '').trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)))];
  return db.countryPolicy;
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.socket?.remoteAddress || '').replace(/^::ffff:/, '').trim();
}

async function detectVisitorCountry(req) {
  const hdrCode = String(
    req.headers['cf-ipcountry'] ||
    req.headers['x-vercel-ip-country'] ||
    req.headers['x-country-code'] ||
    req.headers['fly-client-country'] ||
    req.headers['x-tivo-test-country'] || ''
  ).trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(hdrCode) && hdrCode !== 'XX' && hdrCode !== 'T1') return hdrCode;

  const ip = getClientIp(req);
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('10.') || ip.startsWith('192.168.')) return '';
  const cached = _ipCountryCache.get(ip);
  if (cached && Date.now() - cached.ts < 6 * 60 * 60 * 1000) return cached.cc;
  try {
    const ctrl = new AbortController();
    const tmr = setTimeout(() => ctrl.abort(), 1600);
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=country_code`, { signal: ctrl.signal });
    clearTimeout(tmr);
    const d = await r.json().catch(() => ({}));
    const cc = String(d.country_code || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cc)) {
      _ipCountryCache.set(ip, { cc, ts: Date.now() });
      if (_ipCountryCache.size > 1500) _ipCountryCache.delete(_ipCountryCache.keys().next().value);
      return cc;
    }
  } catch (_) {}
  return '';
}

app.use(async (req, res, next) => {
  const p = String(req.path || '');
  // Admin Portal, Static Assets, Health & SEO are ALWAYS exempt so Admin can never lock themselves out!
  if (
    p.startsWith('/admin') ||
    p.startsWith('/api/admin') ||
    p.startsWith('/assets/') ||
    p.startsWith('/css/') ||
    p.startsWith('/js/') ||
    p.startsWith('/uploads/') ||
    p === '/sw.js' ||
    p === '/robots.txt' ||
    p === '/sitemap.xml' ||
    p === '/favicon.ico'
  ) {
    return next();
  }
  const pol = getCountryPolicy();
  if (!pol.enabled || !pol.bannedCountries.length) return next();

  const isStudioReq = p === '/studio' || p === '/studio.html' || p.startsWith('/api/studio');
  if (pol.scope === 'user' && isStudioReq) return next();
  if (pol.scope === 'studio' && !isStudioReq) return next();

  const cc = await detectVisitorCountry(req);
  if (cc && pol.bannedCountries.includes(cc)) {
    const msg = pol.blockMessage || 'TIVO Service is currently unavailable in your country/region.';
    if (p.startsWith('/api/')) {
      return res.status(451).json({ ok: false, error: msg, countryBlocked: true, countryCode: cc });
    }
    return res.status(451).send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Region Restricted — TIVO</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#070B14;color:#F8FAFC;font-family:system-ui,sans-serif;padding:20px;text-align:center;}.box{max-width:420px;background:#0F172A;border:1px solid rgba(239,68,68,0.45);border-radius:18px;padding:28px 22px;}h1{font-size:19px;margin:0 0 8px;color:#FCA5A5;}p{font-size:13.5px;color:#CBD5E1;line-height:1.6;margin:0;}</style></head><body><div class="box"><h1>Region Unavailable (${cc})</h1><p>${msg.replace(/</g, '&lt;')}</p></div></body></html>`);
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '7d',
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.json') || filePath.endsWith('manifest-studio.json')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
  },
}));
app.get('/uploads/:filename', (req, res) => {
  const fname = path.basename(String(req.params.filename || ''));
  const diskPath = path.join(UPLOAD_DIR, fname);
  if (fs.existsSync(diskPath)) return res.sendFile(diskPath);
  const dataUrl = db.mediaFiles && db.mediaFiles[fname];
  if (dataUrl && typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
    const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (m) {
      res.setHeader('Content-Type', m[1]);
      res.setHeader('Cache-Control', 'public, max-age=2592000');
      return res.send(Buffer.from(m[2], 'base64'));
    }
  }
  return res.status(404).end();
});

const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function getEnvRuntime() {
  return {
    groqApiKey: process.env.GROQ_API_KEY || '',
    groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    googleClientId: String(process.env.GOOGLE_CLIENT_ID || (typeof db !== 'undefined' && db?.appConfig?.googleClientId) || '').trim(),
    stripeSecretKey: String(process.env.STRIPE_SECRET_KEY || '').trim(),
    supplierMode: process.env.SUPPLIER_MODE || 'manual_verified',
    supplierProvider: process.env.SUPPLIER_PROVIDER || 'moogold',
    supplierApiUrl: process.env.SUPPLIER_API_URL || '',
    supplierApiKey: process.env.SUPPLIER_API_KEY || '',
    supplierApiSecret: process.env.SUPPLIER_API_SECRET || '',
    supplierUserId: process.env.SUPPLIER_USER_ID || '',
  };
}

const WAGER_MODES_BY_GAME = {
  mlbb: ['1vs1', '2vs2', '3vs3', '4vs4', '5vs5'],
  pubg: ['1vs1', '2vs2', '3vs3', '4vs4'],
};

function sanitizeWagerMode(raw) {
  const clean = String(raw || '1vs1').trim().slice(0, 24);
  return clean || '1vs1';
}

const POPULAR_GAME_PRESETS = [
  { key: 'hok', name: 'Honor of Kings', shortName: 'HOK', currencyName: 'Tokens', logo: '/assets/images/game-hok.svg', heroIcon: '/assets/images/item-dia.svg', requiresServerId: false, idPlaceholder: '1002345678', eventTag: 'HOK OFFICIAL EVENT', eventTitle: 'Honor of Kings Token Recharge', eventSubtitle: 'Global Direct Tokens • ၂၄ နာရီ စက္ကန့်ပိုင်းအတွင်း ဝင်ရောက်သည်' },
  { key: 'valorant', name: 'Valorant', shortName: 'Valorant', currencyName: 'VP', logo: '/assets/images/game-valorant.svg', heroIcon: '/assets/images/item-pass.svg', requiresServerId: true, idPlaceholder: 'RiotName', serverPlaceholder: 'TAG', eventTag: 'NIGHT MARKET EVENT', eventTitle: 'Valorant Points Direct Top-Up', eventSubtitle: 'SEA / Global Riot ID Instant VP' },
  { key: 'genshin', name: 'Genshin Impact', shortName: 'Genshin', currencyName: 'Genesis Crystals', logo: '/assets/images/game-genshin.svg', heroIcon: '/assets/images/item-dia.svg', requiresServerId: true, idPlaceholder: '800123456', serverPlaceholder: 'Asia', eventTag: 'BANNER RECHARGE', eventTitle: 'Genshin Impact Genesis & Welkin', eventSubtitle: 'Welkin Moon + Direct Crystal Packs' },
  { key: 'codm', name: 'Call of Duty: Mobile', shortName: 'CODM', currencyName: 'CP', logo: '/assets/images/game-codm.svg', heroIcon: '/assets/images/item-uc.svg', requiresServerId: false, idPlaceholder: '6812345678901', eventTag: 'SEASON BATTLE PASS', eventTitle: 'COD Mobile Garena / Global CP', eventSubtitle: 'Instant Call of Duty Points Delivery' },
  { key: 'roblox', name: 'Roblox', shortName: 'Roblox', currencyName: 'Robux', logo: '/assets/images/game-roblox.svg', heroIcon: '/assets/images/item-pass.svg', requiresServerId: false, idPlaceholder: 'RobloxUsername', eventTag: 'ROBUX INSTANT', eventTitle: 'Roblox Gift & Robux Top-Up', eventSubtitle: 'Fast Digital Robux Packages' },
];

const DEFAULT_DB = {
  schemaVersion: 16,
  seasonConfig: { autoMode: true, id: 'winter', name: 'Winter Frost Season', particle: 'snow', mlbbTag: 'MLBB FROST STARLIGHT', pubgTag: 'PUBG WINTER ROYALE', ffTag: 'FF WINTERLANDS', updatedAt: new Date().toISOString() },
  appVersion: APP_VERSION,
  remotePairToken: crypto.randomBytes(6).toString('hex').toUpperCase(),
  socialLinks: { telegram: '', facebook: '', tiktok: '', viber: '' },
  exchangeRates: { thbToMmk: 130, usdToMmk: 4500 },
  banks: [
    { key: 'kbzpay', currency: 'MMK', name: 'KBZPay', logo: '/assets/images/bank-kbzpay.svg', accountName: 'TIVO SHOP', accountNumber: '09-778899001', qrUrl: '', note: 'KBZPay QR Scan သို့မဟုတ် ဖုန်းနံပါတ်ဖြင့် လွှဲနိုင်သည်' },
    { key: 'wavepay', currency: 'MMK', name: 'WavePay', logo: '/assets/images/bank-wavepay.svg', accountName: 'TIVO SHOP', accountNumber: '09-965544332', qrUrl: '', note: 'WavePay QR Scan သို့မဟုတ် တိုက်ရိုက်လွှဲနိုင်သည်' },
    { key: 'ayapay', currency: 'MMK', name: 'AYA Pay / AYA Bank', logo: '/assets/images/bank-ayapay.svg', accountName: 'TIVO SHOP', accountNumber: '09-421100889', qrUrl: '', note: 'AYA Pay QR Scan နှင့် AYA Mobile Banking လက်ခံသည်' },
    { key: 'cbpay', currency: 'MMK', name: 'CB Pay', logo: '/assets/images/bank-cbpay.svg', accountName: 'TIVO SHOP', accountNumber: '0018-6005-0009-4421', qrUrl: '', note: 'CB Pay QR Scan / CB Bank Transfer လက်ခံသည်' },
    { key: 'krungthai', currency: 'THB', name: 'Krungthai Bank', logo: '/assets/images/bank-krungthai.svg', accountName: 'TIVO SHOP (KTB)', accountNumber: '980-1-23456-7', promptPayId: '0812345678', qrUrl: '', note: 'ထိုင်းဘတ် (THB) Krungthai Bank / PromptPay QR ဖြင့် လွှဲနိုင်သည်' },
    { key: 'uabpay', currency: 'MMK', name: 'uabpay / uab Bank', logo: '/assets/images/bank-uabpay.svg', accountName: 'TIVO SHOP', accountNumber: '09-880011223', qrUrl: '', note: 'uabpay QR Scan နှင့် uab Bank Transfer လက်ခံသည်' },
    { key: 'truemoney', currency: 'THB', name: 'TrueMoney Wallet', logo: '/assets/images/bank-truemoney.svg', accountName: 'TIVO SHOP (TH)', accountNumber: '089-123-4567', qrUrl: '', note: 'ထိုင်းဘတ် (THB) TrueMoney Wallet တိုက်ရိုက်လွှဲနိုင်သည်' },
    { key: 'visa', currency: 'USD', name: 'Visa Card', logo: '/assets/images/bank-visa.svg', accountName: 'TIVO SHOP VISA', accountNumber: 'VISA SECURE GATEWAY', qrUrl: '', note: 'Visa Card (USD) — ကတ်အချက်အလက်ဖြင့် တိုက်ရိုက်ငွေချေစနစ်' },
  ],
  gameEvents: [
    { id: 'evt-mlbb-star', gameKey: 'mlbb', tag: 'OFFICIAL RECHARGE EVENT', title: 'MLBB Weekly Pass + Bonus Diamonds', subtitle: '၂၄ နာရီ စက္ကန့်ပိုင်းအတွင်း တိုက်ရိုက်ဝင်ရောက်သည် • Verified Official Rates', posterUrl: '/assets/images/event-mlbb-season.png', ctaLabel: 'MLBB ဝယ်မည်', active: true, createdAt: new Date().toISOString() },
    { id: 'evt-pubg-rp', gameKey: 'pubg', tag: 'ROYALE PASS SEASON', title: 'PUBG Mobile Global UC & Bonus Packs', subtitle: 'Global Server Direct UC • 1vs1 မှ 4vs4 ကြေးပွဲနှင့် ပြိုင်ပွဲများ ပါဝင်နိုင်သည်', posterUrl: '/assets/images/event-pubg-season.png', ctaLabel: 'PUBG UC ဝယ်မည်', active: true, createdAt: new Date().toISOString() },
    { id: 'evt-ff-booyah', gameKey: 'freefire', tag: 'BOOYAH PASS EVENT', title: 'Free Fire Weekly Membership & Diamonds', subtitle: 'Direct UID Instant Top-Up • Official Promo Rates', posterUrl: '/assets/images/event-ff-season.png', ctaLabel: 'Free Fire ဝယ်မည်', active: true, createdAt: new Date().toISOString() },
  ],
  games: [
    {
      key: 'mlbb', name: 'Mobile Legends: Bang Bang', shortName: 'MLBB', category: 'moba', active: true,
      eventTag: 'STARLIGHT & RECHARGE EVENT', eventTitle: 'MLBB Official Diamond Recharge Event', eventSubtitle: 'Weekly Pass + Bonus Diamonds • ၂၄ နာရီ စက္ကန့်ပိုင်းအတွင်း ဝင်ရောက်သည်',
      logo: '/assets/images/game-mlbb.svg', heroIcon: '/assets/images/item-dia.svg', currencyName: 'Diamonds', requiresServerId: true, idPlaceholder: '123456789', serverPlaceholder: '1234',
      packages: [
        { id: 'ml-wkp', supplierSku: 'mlbb_weekly_pass', title: 'Weekly Diamond Pass', amount: '220 Dia Value', bonus: '7-Day Pass', priceMmk: 7200, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-pass.svg' },
        { id: 'ml-77', supplierSku: 'mlbb_77', title: '77 Diamonds', amount: '70 + 7 Bonus', bonus: 'Fast', priceMmk: 5100, discountPct: 0, badge: 'NEW', badgeTone: 'blue', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-86', supplierSku: 'mlbb_86', title: '86 Diamonds', amount: '78 + 8 Bonus', bonus: 'Instant', priceMmk: 5600, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-172', supplierSku: 'mlbb_172', title: '172 Diamonds', amount: '156 + 16 Bonus', bonus: 'Popular', priceMmk: 11100, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-257', supplierSku: 'mlbb_257', title: '257 Diamonds', amount: '234 + 23 Bonus', bonus: 'Instant', priceMmk: 16500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-344', supplierSku: 'mlbb_344', title: '344 Diamonds', amount: '312 + 32 Bonus', bonus: 'Fast', priceMmk: 22000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-514', supplierSku: 'mlbb_514', title: '514 Diamonds', amount: '468 + 46 Bonus', bonus: 'Instant', priceMmk: 32900, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-706', supplierSku: 'mlbb_706', title: '706 Diamonds', amount: '625 + 81 Bonus', bonus: 'Promo', priceMmk: 46800, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-1412', supplierSku: 'mlbb_1412', title: '1,412 Diamonds', amount: '1,250 + 162 Bonus', bonus: 'Best Value', priceMmk: 88500, discountPct: 0, badge: 'BEST', badgeTone: 'blue', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-2195', supplierSku: 'mlbb_2195', title: '2,195 Diamonds', amount: '1,860 + 335 Bonus', bonus: 'VIP Rate', priceMmk: 136000, discountPct: 0, badge: 'PRO', badgeTone: 'gold', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-3688', supplierSku: 'mlbb_3688', title: '3,688 Diamonds', amount: '3,099 + 589 Bonus', bonus: 'Bulk', priceMmk: 228000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ml-5532', supplierSku: 'mlbb_5532', title: '5,532 Diamonds', amount: '4,649 + 883 Bonus', bonus: 'Max Pack', priceMmk: 340000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-dia.svg' },
      ],
    },
    {
      key: 'pubg', name: 'PUBG Mobile', shortName: 'PUBG', category: 'br', active: true,
      eventTag: 'ROYALE PASS A-SERIES EVENT', eventTitle: 'PUBG Mobile Official UC & Royale Pass', eventSubtitle: 'Global Server Instant UC • Extra Bonus Packs ပါဝင်သည်',
      logo: '/assets/images/game-pubg.svg', heroIcon: '/assets/images/item-uc.svg', currencyName: 'UC', requiresServerId: false, idPlaceholder: '5123456789', serverPlaceholder: '',
      packages: [
        { id: 'pubg-60', supplierSku: 'pubg_60', title: '60 UC', amount: '60 UC Global', bonus: 'Instant', priceMmk: 3800, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-uc.svg' },
        { id: 'pubg-325', supplierSku: 'pubg_325', title: '325 UC', amount: '300 + 25 Bonus', bonus: 'RP Starter', priceMmk: 18900, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-uc.svg' },
        { id: 'pubg-660', supplierSku: 'pubg_660', title: '660 UC', amount: '600 + 60 Bonus', bonus: 'Royale Pass', priceMmk: 37500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-uc.svg' },
        { id: 'pubg-1800', supplierSku: 'pubg_1800', title: '1,800 UC', amount: '1,500 + 300 Bonus', bonus: 'Popular', priceMmk: 94500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-uc.svg' },
        { id: 'pubg-3850', supplierSku: 'pubg_3850', title: '3,850 UC', amount: '3,000 + 850 Bonus', bonus: 'Promo', priceMmk: 198000, discountPct: 6, badge: '-6% OFF', badgeTone: 'red', icon: '/assets/images/item-uc.svg' },
        { id: 'pubg-8100', supplierSku: 'pubg_8100', title: '8,100 UC', amount: '6,000 + 2,100 Bonus', bonus: 'Pro Squad', priceMmk: 368000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-uc.svg' },
      ],
    },
    {
      key: 'freefire', name: 'Garena Free Fire', shortName: 'Free Fire', category: 'br', active: true,
      eventTag: 'BOOYAH PASS TOP-UP EVENT', eventTitle: 'Garena Free Fire Diamond Event', eventSubtitle: 'Weekly Membership + Direct Diamonds • ချက်ချင်းဝင်ရောက်သည်',
      logo: '/assets/images/game-freefire.svg', heroIcon: '/assets/images/item-dia.svg', currencyName: 'Diamonds', requiresServerId: false, idPlaceholder: '2145678901', serverPlaceholder: '',
      packages: [
        { id: 'ff-wkm', supplierSku: 'ff_weekly', title: 'Weekly Membership', amount: '450 Dia Value', bonus: 'Daily Claim', priceMmk: 6800, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-pass.svg' },
        { id: 'ff-100', supplierSku: 'ff_100', title: '100 Diamonds', amount: '100 + 10 Bonus', bonus: 'Instant', priceMmk: 3900, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ff-310', supplierSku: 'ff_310', title: '310 Diamonds', amount: '310 + 31 Bonus', bonus: 'Instant', priceMmk: 11500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-dia.svg' },
        { id: 'ff-520', supplierSku: 'ff_520', title: '520 Diamonds', amount: '520 + 52 Bonus', bonus: 'Popular', priceMmk: 19200, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-dia.svg' },
        { id: 'ff-1060', supplierSku: 'ff_1060', title: '1,060 Diamonds', amount: '1,060 + 106 Bonus', bonus: 'Promo', priceMmk: 40200, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-dia.svg' },
        { id: 'ff-2180', supplierSku: 'ff_2180', title: '2,180 Diamonds', amount: '2,180 + 218 Bonus', bonus: 'Best Value', priceMmk: 76500, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-dia.svg' },
      ],
    },
    {
      key: 'hok', name: 'Honor of Kings', shortName: 'Honor of Kings', category: 'mobile', active: true,
      eventTag: 'GLOBAL TOKENS', eventTitle: 'Honor of Kings Official Tokens', eventSubtitle: 'Global UID Direct Tokens • စက္ကန့်ပိုင်းအတွင်း ဝင်ရောက်သည်',
      logo: '/assets/images/game-hok.svg', heroIcon: '/assets/images/item-hok-token.svg', currencyName: 'Tokens', requiresServerId: false, idPlaceholder: '1002345678', serverPlaceholder: '',
      packages: [
        { id: 'hok-wk', supplierSku: 'hok_weekly', title: 'Weekly Card', amount: 'Daily Tokens', bonus: 'Pass', priceMmk: 4800, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-hok-token.svg' },
        { id: 'hok-80', supplierSku: 'hok_80', title: '80 Tokens', amount: '80 + 8 Bonus', bonus: 'Instant', priceMmk: 4200, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-hok-token.svg' },
        { id: 'hok-240', supplierSku: 'hok_240', title: '240 Tokens', amount: '240 + 17 Bonus', bonus: 'Popular', priceMmk: 12500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-hok-token.svg' },
        { id: 'hok-800', supplierSku: 'hok_800', title: '800 Tokens', amount: '800 + 80 Bonus', bonus: 'Instant', priceMmk: 41000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-hok-token.svg' },
        { id: 'hok-2400', supplierSku: 'hok_2400', title: '2,400 Tokens', amount: '2,400 + 360 Bonus', bonus: 'Best Value', priceMmk: 122000, discountPct: 5, badge: '-5% OFF', badgeTone: 'gold', icon: '/assets/images/item-hok-token.svg' },
      ],
    },
    {
      key: 'genshin', name: 'Genshin Impact', shortName: 'Genshin Impact', category: 'mobile', active: true,
      eventTag: 'GENESIS CRYSTALS', eventTitle: 'Genshin Impact Official Top-Up', eventSubtitle: 'Asia / Global UID • Blessing of the Welkin Moon & Crystals',
      logo: '/assets/images/game-genshin.svg', heroIcon: '/assets/images/item-genshin-crystal.svg', currencyName: 'Crystals', requiresServerId: true, idPlaceholder: '800123456', serverPlaceholder: 'Asia',
      packages: [
        { id: 'gi-welkin', supplierSku: 'gi_welkin', title: 'Blessing of the Welkin Moon', amount: '3,000 Primogems', bonus: '30 Days', priceMmk: 18500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-genshin-crystal.svg' },
        { id: 'gi-300', supplierSku: 'gi_300', title: '300 + 30 Genesis Crystals', amount: '330 Crystals', bonus: 'Instant', priceMmk: 18800, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-genshin-crystal.svg' },
        { id: 'gi-980', supplierSku: 'gi_980', title: '980 + 110 Genesis Crystals', amount: '1,090 Crystals', bonus: 'Popular', priceMmk: 56000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-genshin-crystal.svg' },
        { id: 'gi-1980', supplierSku: 'gi_1980', title: '1,980 + 260 Genesis Crystals', amount: '2,240 Crystals', bonus: 'Fast', priceMmk: 112000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-genshin-crystal.svg' },
        { id: 'gi-6480', supplierSku: 'gi_6480', title: '6,480 + 1,600 Genesis Crystals', amount: '8,080 Crystals', bonus: 'Max Pack', priceMmk: 345000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-genshin-crystal.svg' },
      ],
    },
    {
      key: 'codm', name: 'Call of Duty: Mobile', shortName: 'COD Mobile', category: 'mobile', active: true,
      eventTag: 'BATTLE PASS CP', eventTitle: 'Call of Duty: Mobile CP Recharge', eventSubtitle: 'Garena / Global Direct CP • Instant Delivery',
      logo: '/assets/images/game-codm.svg', heroIcon: '/assets/images/item-codm-cp.svg', currencyName: 'CP', requiresServerId: false, idPlaceholder: '6812345678901', serverPlaceholder: '',
      packages: [
        { id: 'cod-80', supplierSku: 'codm_80', title: '80 CP', amount: '80 COD Points', bonus: 'Instant', priceMmk: 4500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-codm-cp.svg' },
        { id: 'cod-420', supplierSku: 'codm_420', title: '420 CP', amount: '400 + 20 Bonus', bonus: 'Battle Pass', priceMmk: 21500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-codm-cp.svg' },
        { id: 'cod-880', supplierSku: 'codm_880', title: '880 CP', amount: '800 + 80 Bonus', bonus: 'Instant', priceMmk: 42500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-codm-cp.svg' },
        { id: 'cod-2400', supplierSku: 'codm_2400', title: '2,400 CP', amount: '2,000 + 400 Bonus', bonus: 'Best Value', priceMmk: 108000, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-codm-cp.svg' },
      ],
    },
    {
      key: 'valorant', name: 'Valorant', shortName: 'Valorant', category: 'pc', active: true,
      eventTag: 'RIOT ID DIRECT', eventTitle: 'Valorant Points (VP) Direct Top-Up', eventSubtitle: 'SEA / Global Riot ID (Name#TAG) Instant VP',
      logo: '/assets/images/game-valorant.svg', heroIcon: '/assets/images/item-valorant-vp.svg', currencyName: 'VP', requiresServerId: true, idPlaceholder: 'RiotName', serverPlaceholder: 'TAG',
      packages: [
        { id: 'val-475', supplierSku: 'val_475', title: '475 VP', amount: 'SEA / Global', bonus: 'Instant', priceMmk: 19500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-valorant-vp.svg' },
        { id: 'val-1000', supplierSku: 'val_1000', title: '1,000 VP', amount: 'Battle Pass Pack', bonus: 'Popular', priceMmk: 39500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-valorant-vp.svg' },
        { id: 'val-2050', supplierSku: 'val_2050', title: '2,050 VP', amount: 'Bundle Ready', bonus: 'Fast', priceMmk: 78000, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-valorant-vp.svg' },
        { id: 'val-5350', supplierSku: 'val_5350', title: '5,350 VP', amount: 'Pro Collection', bonus: 'Best Value', priceMmk: 196000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-valorant-vp.svg' },
      ],
    },
    {
      key: 'roblox', name: 'Roblox', shortName: 'Roblox', category: 'mobile', active: true,
      eventTag: 'ROBUX DIGITAL', eventTitle: 'Roblox Official Robux Packages', eventSubtitle: 'Global Robux Top-Up • Fast & Verified Delivery',
      logo: '/assets/images/game-roblox.svg', heroIcon: '/assets/images/item-robux.svg', currencyName: 'Robux', requiresServerId: false, idPlaceholder: 'RobloxUsername', serverPlaceholder: '',
      packages: [
        { id: 'rbx-400', supplierSku: 'rbx_400', title: '400 Robux', amount: '400 R$', bonus: 'Instant', priceMmk: 22000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-robux.svg' },
        { id: 'rbx-800', supplierSku: 'rbx_800', title: '800 Robux', amount: '800 R$', bonus: 'Popular', priceMmk: 43000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-robux.svg' },
        { id: 'rbx-1700', supplierSku: 'rbx_1700', title: '1,700 Robux', amount: '1,700 R$', bonus: 'Best Value', priceMmk: 86000, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-robux.svg' },
      ],
    },
    {
      key: 'steam', name: 'Steam Wallet Code', shortName: 'Steam Wallet', category: 'voucher', active: true,
      eventTag: 'GLOBAL DIGITAL CODE', eventTitle: 'Steam Wallet Gift Codes (USD / THB)', eventSubtitle: 'Official Digital Redeem Code • PC Games & Dota 2 / CS2',
      logo: '/assets/images/game-steam.svg', heroIcon: '/assets/images/item-steam.svg', currencyName: 'Wallet Code', requiresServerId: false, idPlaceholder: 'Email / Delivery Contact', serverPlaceholder: '',
      packages: [
        { id: 'stm-5', supplierSku: 'steam_5usd', title: 'Steam $5 USD Code', amount: 'Global / US', bonus: 'Digital Code', priceMmk: 23500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-steam.svg' },
        { id: 'stm-10', supplierSku: 'steam_10usd', title: 'Steam $10 USD Code', amount: 'Global / US', bonus: 'Popular', priceMmk: 46500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-steam.svg' },
        { id: 'stm-20', supplierSku: 'steam_20usd', title: 'Steam $20 USD Code', amount: 'Global / US', bonus: 'Fast', priceMmk: 92000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-steam.svg' },
        { id: 'stm-50', supplierSku: 'steam_50usd', title: 'Steam $50 USD Code', amount: 'Global / US', bonus: 'VIP Rate', priceMmk: 228000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-steam.svg' },
      ],
    },
    {
      key: 'telegram', name: 'Telegram Stars & Premium', shortName: 'Telegram', category: 'voucher', active: true,
      eventTag: 'OFFICIAL SUBSCRIPTION', eventTitle: 'Telegram Stars & Premium Gift', eventSubtitle: '@username တိုက်ရိုက်ပို့ပေးသည် • No Password Needed',
      logo: '/assets/images/game-telegram.svg', heroIcon: '/assets/images/item-tg-stars.svg', currencyName: 'Stars / Premium', requiresServerId: false, idPlaceholder: '@username', serverPlaceholder: '',
      packages: [
        { id: 'tg-100s', supplierSku: 'tg_stars_100', title: '100 Telegram Stars', amount: 'Direct Gift', bonus: 'Instant', priceMmk: 9500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-tg-stars.svg' },
        { id: 'tg-500s', supplierSku: 'tg_stars_500', title: '500 Telegram Stars', amount: 'Direct Gift', bonus: 'Popular', priceMmk: 44000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-tg-stars.svg' },
        { id: 'tg-p3m', supplierSku: 'tg_prem_3m', title: 'Telegram Premium (3 Months)', amount: 'Official Gift', bonus: 'Verified', priceMmk: 56000, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-tg-stars.svg' },
        { id: 'tg-p12m', supplierSku: 'tg_prem_12m', title: 'Telegram Premium (12 Months)', amount: '1 Year Gift', bonus: 'Best Value', priceMmk: 165000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-tg-stars.svg' },
      ],
    },
    {
      key: 'gplay', name: 'Google Play Gift Card', shortName: 'Google Play', category: 'voucher', active: true,
      eventTag: 'DIGITAL VOUCHER', eventTitle: 'Google Play Gift Cards (US Region)', eventSubtitle: 'Apps, Games & Subscriptions Redeem Code',
      logo: '/assets/images/game-gplay.svg', heroIcon: '/assets/images/item-gplay.svg', currencyName: 'Gift Code', requiresServerId: false, idPlaceholder: 'Email / Delivery Contact', serverPlaceholder: '',
      packages: [
        { id: 'gp-5', supplierSku: 'gplay_5', title: 'Google Play $5 USD', amount: 'US Region Code', bonus: 'Instant', priceMmk: 24000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-gplay.svg' },
        { id: 'gp-10', supplierSku: 'gplay_10', title: 'Google Play $10 USD', amount: 'US Region Code', bonus: 'Popular', priceMmk: 47500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-gplay.svg' },
        { id: 'gp-25', supplierSku: 'gplay_25', title: 'Google Play $25 USD', amount: 'US Region Code', bonus: 'Best Value', priceMmk: 118000, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-gplay.svg' },
      ],
    },
    {
      key: 'chatgpt', name: 'ChatGPT Plus & Pro', shortName: 'ChatGPT', category: 'ai', active: true,
      eventTag: 'OFFICIAL AI PLAN', eventTitle: 'ChatGPT Plus & Pro Global Subscription', eventSubtitle: 'တရားဝင် အကောင့် Upgrade • ၂၄ နာရီ ဝန်ဆောင်မှု',
      logo: '/assets/images/ai-chatgpt.svg', heroIcon: '/assets/images/item-ai-pro.svg', currencyName: 'AI Plan',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'OpenAI / ChatGPT အီးမေးလ်', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'ai-gpt-1m-s', supplierSku: 'chatgpt_plus_1m_shared', title: 'ChatGPT Plus (1 Month)', amount: 'Shared Plan', bonus: 'Popular', priceMmk: 22000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-gpt-1m-p', supplierSku: 'chatgpt_plus_1m_private', title: 'ChatGPT Plus (1M Private)', amount: 'Personal Account', bonus: 'Official', priceMmk: 88000, discountPct: 0, badge: 'OFFICIAL', badgeTone: 'gold', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-gpt-3m', supplierSku: 'chatgpt_plus_3m', title: 'ChatGPT Plus (3 Months)', amount: 'Private Upgrade', bonus: 'Save', priceMmk: 255000, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-gpt-pro', supplierSku: 'chatgpt_pro_1m', title: 'ChatGPT Pro (1 Month)', amount: 'Unlimited Pro', bonus: 'VIP', priceMmk: 880000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'gemini-ai', name: 'Google Gemini AI Pro', shortName: 'Gemini AI', category: 'ai', active: true,
      eventTag: 'GOOGLE AI PRO', eventTitle: 'Google One AI Pro + 2TB Storage', eventSubtitle: 'Gemini Advanced နှင့် 2TB Cloud • တရားဝင် Upgrade',
      logo: '/assets/images/ai-gemini.svg', heroIcon: '/assets/images/item-ai-pro.svg', currencyName: 'AI Plan',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Google Account အီးမေးလ်', idPlaceholder: 'yourname@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'ai-gem-1m', supplierSku: 'gemini_pro_1m', title: 'Gemini AI Pro (1 Month)', amount: 'Pro + 2TB', bonus: 'Official', priceMmk: 85000, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-gem-3m', supplierSku: 'gemini_pro_3m', title: 'Gemini AI Pro (3 Months)', amount: 'Pro + 2TB', bonus: 'Best Value', priceMmk: 245000, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-gem-1y', supplierSku: 'gemini_pro_1y', title: 'Gemini AI Pro (1 Year)', amount: 'Annual Plan', bonus: 'VIP', priceMmk: 890000, discountPct: 0, badge: 'ANNUAL', badgeTone: 'gold', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'claude-ai', name: 'Claude Pro AI', shortName: 'Claude AI', category: 'ai', active: true,
      eventTag: 'CODING & WRITING AI', eventTitle: 'Claude Pro Official Plan', eventSubtitle: 'Coding နှင့် အသေးစိတ် ရေးသားမှုအတွက် Pro AI',
      logo: '/assets/images/ai-claude.svg', heroIcon: '/assets/images/item-ai-pro.svg', currencyName: 'AI Plan',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Claude Account အီးမေးလ်', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'ai-cld-1m', supplierSku: 'claude_pro_1m', title: 'Claude Pro (1 Month)', amount: 'Private Plan', bonus: 'Official', priceMmk: 92000, discountPct: 0, badge: 'PRO', badgeTone: 'blue', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-cld-3m', supplierSku: 'claude_pro_3m', title: 'Claude Pro (3 Months)', amount: 'Private Plan', bonus: 'Save', priceMmk: 268000, discountPct: 0, badge: 'SAVE', badgeTone: 'gold', icon: '/assets/images/item-ai-pro.svg' },
      ],
    },
    {
      key: 'midjourney', name: 'Midjourney AI', shortName: 'Midjourney', category: 'ai', active: true,
      eventTag: 'AI ART STUDIO', eventTitle: 'Midjourney Official Subscription', eventSubtitle: 'အရည်အသွေးမြင့် AI ပုံဖန်တီးမှု Plan များ',
      logo: '/assets/images/ai-midjourney.svg', heroIcon: '/assets/images/item-ai-pro.svg', currencyName: 'AI Plan',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Discord / Midjourney အီးမေးလ်', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'ai-mj-basic', supplierSku: 'mj_basic_1m', title: 'Basic Plan (1 Month)', amount: '3.3h Fast GPU', bonus: 'Starter', priceMmk: 48000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-mj-std', supplierSku: 'mj_std_1m', title: 'Standard Plan (1M)', amount: '15h Fast GPU', bonus: 'Popular', priceMmk: 138000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-ai-pro.svg' },
        { id: 'ai-mj-pro', supplierSku: 'mj_pro_1m', title: 'Pro Plan (1 Month)', amount: '30h Fast GPU', bonus: 'Pro', priceMmk: 272000, discountPct: 0, badge: 'PRO', badgeTone: 'gold', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'capcut', name: 'CapCut Pro', shortName: 'CapCut Pro', category: 'apps', active: true,
      eventTag: 'VIDEO EDITING PRO', eventTitle: 'CapCut Pro Official Upgrade', eventSubtitle: 'Watermark မပါ • Pro Effects နှင့် AI Tools အစုံ',
      logo: '/assets/images/app-capcut.svg', heroIcon: '/assets/images/item-sub-crown.svg', currencyName: 'Pro Plan',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'CapCut Account အီးမေးလ်', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'app-cc-1m', supplierSku: 'capcut_1m', title: 'CapCut Pro (1 Month)', amount: '30 Days Pro', bonus: 'Fast', priceMmk: 14500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-cc-3m', supplierSku: 'capcut_3m', title: 'CapCut Pro (3 Months)', amount: '90 Days Pro', bonus: 'Save', priceMmk: 39000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-cc-1y', supplierSku: 'capcut_1y', title: 'CapCut Pro (1 Year)', amount: '365 Days Pro', bonus: 'Best Value', priceMmk: 135000, discountPct: 5, badge: '-5% OFF', badgeTone: 'red', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'canva', name: 'Canva Pro', shortName: 'Canva Pro', category: 'apps', active: true,
      eventTag: 'DESIGN STUDIO PRO', eventTitle: 'Canva Pro Official Access', eventSubtitle: 'Premium Templates • Background Remover • Brand Kit',
      logo: '/assets/images/app-canva.svg', heroIcon: '/assets/images/item-sub-crown.svg', currencyName: 'Pro Plan',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Canva Account အီးမေးလ်', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'app-cnv-1m', supplierSku: 'canva_1m', title: 'Canva Pro (1 Month)', amount: 'Full Pro Access', bonus: 'Instant', priceMmk: 7500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-cnv-1y', supplierSku: 'canva_1y', title: 'Canva Pro (1 Year)', amount: '365 Days Pro', bonus: 'Popular', priceMmk: 55000, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'yt-premium', name: 'YouTube Premium', shortName: 'YouTube', category: 'apps', active: true,
      eventTag: 'AD-FREE STREAMING', eventTitle: 'YouTube Premium + YT Music', eventSubtitle: 'ကြော်ငြာမပါ • Background Play နှင့် YT Music',
      logo: '/assets/images/app-youtube.svg', heroIcon: '/assets/images/item-sub-crown.svg', currencyName: 'Premium',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'YouTube Gmail လိပ်စာ', idPlaceholder: 'yourname@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'app-yt-1m', supplierSku: 'yt_1m', title: 'YouTube Premium (1M)', amount: '30 Days', bonus: 'Fast', priceMmk: 9500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-yt-3m', supplierSku: 'yt_3m', title: 'YouTube Premium (3M)', amount: '90 Days', bonus: 'Save', priceMmk: 26500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-yt-1y', supplierSku: 'yt_1y', title: 'YouTube Premium (1Y)', amount: '365 Days', bonus: 'Best Value', priceMmk: 95000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'spotify', name: 'Spotify Premium', shortName: 'Spotify', category: 'apps', active: true,
      eventTag: 'MUSIC STREAMING', eventTitle: 'Spotify Premium Official Plan', eventSubtitle: 'ကြော်ငြာမပါ • Offline Download • အသံကြည်လင်',
      logo: '/assets/images/app-spotify.svg', heroIcon: '/assets/images/item-sub-crown.svg', currencyName: 'Premium',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Spotify Account အီးမေးလ်', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'app-sp-1m', supplierSku: 'spotify_1m', title: 'Spotify Premium (1M)', amount: 'Individual', bonus: 'Instant', priceMmk: 11000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-sp-3m', supplierSku: 'spotify_3m', title: 'Spotify Premium (3M)', amount: '90 Days', bonus: 'Save', priceMmk: 31000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/item-sub-crown.svg' },
        { id: 'app-sp-1y', supplierSku: 'spotify_1y', title: 'Spotify Premium (1Y)', amount: '365 Days', bonus: 'Best Value', priceMmk: 112000, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/item-sub-crown.svg' },
      ],
    },
    {
      key: 'playstation', name: 'PlayStation Store Card', shortName: 'PlayStation', category: 'voucher', active: true,
      eventTag: 'GLOBAL PSN CODE', eventTitle: 'PlayStation Store Gift Cards (US)', eventSubtitle: 'PS4 / PS5 ဂိမ်းနှင့် PS Plus ဝယ်ယူရန် တရားဝင် Code',
      logo: '/assets/images/game-playstation.svg', heroIcon: '/assets/images/game-playstation.svg', currencyName: 'PSN Code',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Code လက်ခံမည့် အီးမေးလ် / Telegram', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'psn-10', supplierSku: 'psn_10_usd', title: 'PSN $10 Gift Card', amount: 'US Region Code', bonus: 'Instant', priceMmk: 46500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-playstation.svg' },
        { id: 'psn-25', supplierSku: 'psn_25_usd', title: 'PSN $25 Gift Card', amount: 'US Region Code', bonus: 'Popular', priceMmk: 114500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-playstation.svg' },
        { id: 'psn-50', supplierSku: 'psn_50_usd', title: 'PSN $50 Gift Card', amount: 'US Region Code', bonus: 'Fast', priceMmk: 227000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-playstation.svg' },
      ],
    },
    {
      key: 'apple-card', name: 'Apple Gift Card', shortName: 'Apple Card', category: 'voucher', active: true,
      eventTag: 'APP STORE & ICLOUD', eventTitle: 'Apple Gift Card (US Global)', eventSubtitle: 'App Store, iCloud+ နှင့် In-App ဝယ်ယူမှုများအတွက်',
      logo: '/assets/images/game-apple.svg', heroIcon: '/assets/images/game-apple.svg', currencyName: 'Gift Code',
      requiresServerId: false, skipGameVerify: true, accountLabel: 'Code လက်ခံမည့် အီးမေးလ် / Telegram', idPlaceholder: 'example@gmail.com', serverPlaceholder: '',
      packages: [
        { id: 'apl-10', supplierSku: 'apple_10_usd', title: 'Apple $10 Gift Card', amount: 'US Code', bonus: 'Instant', priceMmk: 46500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-apple.svg' },
        { id: 'apl-25', supplierSku: 'apple_25_usd', title: 'Apple $25 Gift Card', amount: 'US Code', bonus: 'Popular', priceMmk: 114500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-apple.svg' },
        { id: 'apl-50', supplierSku: 'apple_50_usd', title: 'Apple $50 Gift Card', amount: 'US Code', bonus: 'Fast', priceMmk: 227000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-apple.svg' },
      ],
    },
    {
      key: 'tiktok-coins', name: 'TikTok Coins (Live Recharge)', shortName: 'TikTok Coins', category: 'voucher', active: true,
      eventTag: 'OFFICIAL LIVE COINS', eventTitle: 'TikTok Coins Instant Top-Up', eventSubtitle: 'TikTok Live လက်ဆောင်ပေးရန် အမြန်ငွေဖြည့် • အသက်သာဆုံးဈေး',
      logo: '/assets/images/game-tiktok-coins.svg', heroIcon: '/assets/images/game-tiktok-coins.svg', currencyName: 'Coins', requiresServerId: false, idPlaceholder: '@username', serverPlaceholder: '',
      packages: [
        { id: 'tt-70', supplierSku: 'tiktok_70', title: '70 TikTok Coins', amount: '70 Coins', bonus: 'Instant', priceMmk: 4200, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/game-tiktok-coins.svg' },
        { id: 'tt-350', supplierSku: 'tiktok_350', title: '350 TikTok Coins', amount: '350 Coins', bonus: 'Popular', priceMmk: 20500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-tiktok-coins.svg' },
        { id: 'tt-700', supplierSku: 'tiktok_700', title: '700 TikTok Coins', amount: '700 Coins', bonus: 'Fast', priceMmk: 40500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-tiktok-coins.svg' },
        { id: 'tt-1400', supplierSku: 'tiktok_1400', title: '1,400 TikTok Coins', amount: '1400 Coins', bonus: 'VIP', priceMmk: 80000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/game-tiktok-coins.svg' },
        { id: 'tt-3500', supplierSku: 'tiktok_3500', title: '3,500 TikTok Coins', amount: '3500 Coins', bonus: 'Best Value', priceMmk: 198000, discountPct: 0, badge: 'BEST', badgeTone: 'gold', icon: '/assets/images/game-tiktok-coins.svg' },
      ],
    },
    {
      key: 'netflix', name: 'Netflix Premium (4K UHD)', shortName: 'Netflix 4K', category: 'apps', active: true,
      eventTag: '4K ULTRA HD STREAMING', eventTitle: 'Netflix Premium Plans', eventSubtitle: '4K UHD • TV, Phone & Laptop အကုန်ကြည့်နိုင် • Warranty အပြည့်',
      logo: '/assets/images/app-netflix.svg', heroIcon: '/assets/images/app-netflix.svg', currencyName: 'Plans', requiresServerId: false, idPlaceholder: 'Phone / Telegram / Email', serverPlaceholder: '',
      packages: [
        { id: 'nf-1m-share', supplierSku: 'netflix_1m_profile', title: 'Netflix 4K (1 Profile • 1 Month)', amount: '1 Month PIN Lock', bonus: 'Warranty', priceMmk: 14500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/app-netflix.svg' },
        { id: 'nf-3m-share', supplierSku: 'netflix_3m_profile', title: 'Netflix 4K (1 Profile • 3 Months)', amount: '3 Months PIN Lock', bonus: 'Save 10%', priceMmk: 41000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/app-netflix.svg' },
        { id: 'nf-1m-priv', supplierSku: 'netflix_1m_private', title: 'Netflix 4K Private Full Account (1M)', amount: '5 Profiles Full', bonus: 'Private', priceMmk: 58000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/app-netflix.svg' },
      ],
    },
    {
      key: 'bloodstrike', name: 'Blood Strike (Global)', shortName: 'Blood Strike', category: 'br', active: true,
      eventTag: 'STRIKE PASS & GOLD', eventTitle: 'Blood Strike Direct Gold Top-Up', eventSubtitle: 'UID ထည့်ရုံဖြင့် စက္ကန့်ပိုင်းအတွင်း Gold တိုက်ရိုက်ဝင်ရောက်သည်',
      logo: '/assets/images/game-bloodstrike.svg', heroIcon: '/assets/images/game-bloodstrike.svg', currencyName: 'Gold', requiresServerId: false, idPlaceholder: 'Player UID', serverPlaceholder: '',
      packages: [
        { id: 'bs-100', supplierSku: 'bloodstrike_100', title: '100 + 5 Gold', amount: '105 Gold', bonus: 'Instant', priceMmk: 4600, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/game-bloodstrike.svg' },
        { id: 'bs-300', supplierSku: 'bloodstrike_300', title: '300 + 20 Gold', amount: '320 Gold', bonus: 'Fast', priceMmk: 13500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-bloodstrike.svg' },
        { id: 'bs-500', supplierSku: 'bloodstrike_500', title: '500 + 40 Gold', amount: '540 Gold', bonus: 'Strike Pass', priceMmk: 22000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-bloodstrike.svg' },
        { id: 'bs-1000', supplierSku: 'bloodstrike_1000', title: '1000 + 100 Gold', amount: '1100 Gold', bonus: 'Bonus', priceMmk: 43500, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/game-bloodstrike.svg' },
      ],
    },
    {
      key: 'garena-shells', name: 'Garena Shells PIN', shortName: 'Garena Shells', category: 'voucher', active: true,
      eventTag: 'OFFICIAL GARENA PIN', eventTitle: 'Garena Shells Top-Up Voucher', eventSubtitle: 'Free Fire, RoV, CODM အတွက် တရားဝင် Garena PIN ကုဒ်',
      logo: '/assets/images/game-garena.svg', heroIcon: '/assets/images/game-garena.svg', currencyName: 'Shells', requiresServerId: false, idPlaceholder: 'Email / Phone (PIN ပို့ရန်)', serverPlaceholder: '',
      packages: [
        { id: 'gs-33', supplierSku: 'garena_33', title: '33 Garena Shells PIN', amount: '33 Shells', bonus: 'Instant PIN', priceMmk: 3600, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-garena.svg' },
        { id: 'gs-66', supplierSku: 'garena_66', title: '66 Garena Shells PIN', amount: '66 Shells', bonus: 'Fast', priceMmk: 7100, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-garena.svg' },
        { id: 'gs-165', supplierSku: 'garena_165', title: '165 Garena Shells PIN', amount: '165 Shells', bonus: 'Hot', priceMmk: 17500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/game-garena.svg' },
        { id: 'gs-330', supplierSku: 'garena_330', title: '330 Garena Shells PIN', amount: '330 Shells', bonus: 'Best', priceMmk: 34500, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/game-garena.svg' },
      ],
    },
    {
      key: 'razer-gold', name: 'Razer Gold Global PIN', shortName: 'Razer Gold', category: 'voucher', active: true,
      eventTag: 'UNIVERSAL GAMING PIN', eventTitle: 'Razer Gold Global Voucher', eventSubtitle: 'ဂိမ်းပေါင်း ၁၀၀၀+ ငွေဖြည့်နိုင်သော Razer Gold Global PIN',
      logo: '/assets/images/game-razer.svg', heroIcon: '/assets/images/game-razer.svg', currencyName: 'USD PIN', requiresServerId: false, idPlaceholder: 'Email / Phone', serverPlaceholder: '',
      packages: [
        { id: 'rg-5', supplierSku: 'razer_5usd', title: 'Razer Gold $5 PIN', amount: '$5 Global', bonus: 'Instant', priceMmk: 23500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-razer.svg' },
        { id: 'rg-10', supplierSku: 'razer_10usd', title: 'Razer Gold $10 PIN', amount: '$10 Global', bonus: 'Hot', priceMmk: 46500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/game-razer.svg' },
        { id: 'rg-20', supplierSku: 'razer_20usd', title: 'Razer Gold $20 PIN', amount: '$20 Global', bonus: 'VIP', priceMmk: 92500, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/game-razer.svg' },
      ],
    },
    {
      key: 'delta-force', name: 'Delta Force / Arena Breakout', shortName: 'Delta Force', category: 'br', active: true,
      eventTag: 'TACTICAL FPS TOP-UP', eventTitle: 'Delta Force & Arena Breakout Coins', eventSubtitle: 'Direct UID Instant Delivery • Global Server',
      logo: '/assets/images/game-deltaforce.svg', heroIcon: '/assets/images/game-deltaforce.svg', currencyName: 'Coins', requiresServerId: false, idPlaceholder: 'Player UID', serverPlaceholder: '',
      packages: [
        { id: 'df-60', supplierSku: 'deltaforce_60', title: '60 Delta Coins', amount: '60 Coins', bonus: 'Fast', priceMmk: 4800, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/game-deltaforce.svg' },
        { id: 'df-300', supplierSku: 'deltaforce_300', title: '300 + 20 Delta Coins', amount: '320 Coins', bonus: 'Popular', priceMmk: 22500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-deltaforce.svg' },
        { id: 'df-680', supplierSku: 'deltaforce_680', title: '680 + 70 Delta Coins', amount: '750 Coins', bonus: 'Hot', priceMmk: 45500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/game-deltaforce.svg' },
      ],
    },
    {
      key: 'supercell', name: 'Clash of Clans / Supercell', shortName: 'Supercell', category: 'mobile', active: true,
      eventTag: 'GOLD PASS & GEMS', eventTitle: 'Supercell Official Gold Pass & Gems', eventSubtitle: 'Clash of Clans, Clash Royale & Brawl Stars Official Top-Up',
      logo: '/assets/images/game-supercell.svg', heroIcon: '/assets/images/game-supercell.svg', currencyName: 'Gems', requiresServerId: false, idPlaceholder: 'Player Tag (#ABC123)', serverPlaceholder: '',
      packages: [
        { id: 'sc-gp', supplierSku: 'coc_goldpass', title: 'COC Gold Pass (Season)', amount: '1 Season Pass', bonus: 'Best Seller', priceMmk: 31500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/game-supercell.svg' },
        { id: 'sc-500', supplierSku: 'coc_500gems', title: '500 Gems Pack', amount: '500 Gems', bonus: 'Instant', priceMmk: 23000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/game-supercell.svg' },
        { id: 'sc-1200', supplierSku: 'coc_1200gems', title: '1,200 Gems Pack', amount: '1200 Gems', bonus: 'Bonus', priceMmk: 45500, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/game-supercell.svg' },
      ],
    },
    {
      key: 'discord-nitro', name: 'Discord Nitro & Boost', shortName: 'Discord Nitro', category: 'apps', active: true,
      eventTag: 'GAMING COMMUNITY PRO', eventTitle: 'Discord Nitro Subscriptions', eventSubtitle: 'HD Screen Share, Custom Emojis & 2 Server Boosts',
      logo: '/assets/images/app-discord.svg', heroIcon: '/assets/images/app-discord.svg', currencyName: 'Plans', requiresServerId: false, idPlaceholder: 'Discord Username', serverPlaceholder: '',
      packages: [
        { id: 'dc-basic', supplierSku: 'discord_nitro_basic_1m', title: 'Nitro Basic (1 Month)', amount: '1 Month', bonus: 'Fast', priceMmk: 14500, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/app-discord.svg' },
        { id: 'dc-full', supplierSku: 'discord_nitro_1m', title: 'Nitro + 2 Boosts (1 Month)', amount: 'Full Nitro', bonus: 'Popular', priceMmk: 34500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/app-discord.svg' },
        { id: 'dc-1y', supplierSku: 'discord_nitro_1y', title: 'Nitro Full (1 Year)', amount: '12 Months', bonus: 'Save 25%', priceMmk: 320000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/app-discord.svg' },
      ],
    },
    {
      key: 'vpn-pro', name: 'VPN Premium (Express / Nord)', shortName: 'VPN Pro', category: 'apps', active: true,
      eventTag: 'FAST & SECURE CONNECTION', eventTitle: 'Premium High-Speed VPN Keys', eventSubtitle: 'ဂိမ်း Ping ငြိမ်ပြီး Facebook/YouTube/AI အမြန်သုံးနိုင်သော VPN',
      logo: '/assets/images/app-vpn.svg', heroIcon: '/assets/images/app-vpn.svg', currencyName: 'Plans', requiresServerId: false, idPlaceholder: 'Phone / Email', serverPlaceholder: '',
      packages: [
        { id: 'vpn-1m', supplierSku: 'vpn_pro_1m', title: 'VPN Premium (1 Month)', amount: '1 Device • Fast', bonus: 'Warranty', priceMmk: 11500, discountPct: 0, badge: 'HOT', badgeTone: 'red', icon: '/assets/images/app-vpn.svg' },
        { id: 'vpn-3m', supplierSku: 'vpn_pro_3m', title: 'VPN Premium (3 Months)', amount: '3 Months Key', bonus: 'Popular', priceMmk: 31000, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/app-vpn.svg' },
        { id: 'vpn-1y', supplierSku: 'vpn_pro_1y', title: 'VPN Premium (1 Year Private)', amount: '12 Months', bonus: 'Best Value', priceMmk: 98000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/app-vpn.svg' },
      ],
    },
    {
      key: 'disney-plus', name: 'Disney+ / Prime Video', shortName: 'Disney+ & Prime', category: 'apps', active: true,
      eventTag: 'MOVIES & SERIES HD', eventTitle: 'Disney+ Hotstar & Amazon Prime', eventSubtitle: 'ရုပ်ရှင်နှင့် စီးရီးအသစ်များ HD/4K တိုက်ရိုက်ကြည့်ရှုရန်',
      logo: '/assets/images/app-disney.svg', heroIcon: '/assets/images/app-disney.svg', currencyName: 'Plans', requiresServerId: false, idPlaceholder: 'Phone / Email', serverPlaceholder: '',
      packages: [
        { id: 'dp-1m', supplierSku: 'disney_1m', title: 'Disney+ Premium (1 Month)', amount: '1 Month HD', bonus: 'Fast', priceMmk: 13500, discountPct: 0, badge: 'POPULAR', badgeTone: 'blue', icon: '/assets/images/app-disney.svg' },
        { id: 'pv-1m', supplierSku: 'prime_1m', title: 'Amazon Prime Video (1 Month)', amount: '1 Month 4K', bonus: 'Warranty', priceMmk: 12000, discountPct: 0, badge: '', badgeTone: '', icon: '/assets/images/app-disney.svg' },
        { id: 'dp-combo', supplierSku: 'disney_prime_3m', title: 'Disney+ & Prime Combo (3M)', amount: '3 Months Combo', bonus: 'Save 15%', priceMmk: 59000, discountPct: 0, badge: 'VIP', badgeTone: 'gold', icon: '/assets/images/app-disney.svg' },
      ],
    }
  ],
  regularLive: {
    isLive: false, title: '', description: '', activePlatform: 'youtube', youtubeUrl: '', facebookUrl: '', tiktokUrl: '',
    autoEndEnabled: true, lastProbeStatus: 'idle', lastCheckedAt: null,
    likes: 0, reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 }, userReactions: {}, updatedAt: new Date().toISOString(),
  },
  regularComments: [],
  liveMatch: {
    isLive: false, game: 'Mobile Legends: Bang Bang', matchTitle: '', formatLabel: '', streamUrl: '', streamType: 'youtube',
    streamSources: { youtube: '', facebook: '', tiktok: '', hls: '' }, autoEndEnabled: true, lastProbeStatus: 'idle',
    teamA: { name: '', logo: '/assets/images/team-alpha.svg', score: 0 },
    teamB: { name: '', logo: '/assets/images/team-omega.svg', score: 0 },
    likes: 0, reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 }, userReactions: {},
    recordLiveActive: false, recordHasAudio: true, lastRecordedClip: null,
    multistream: { youtube: { enabled: false, serverUrl: 'rtmp://a.rtmp.youtube.com/live2/', streamKey: '' }, facebook: { enabled: false, serverUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/', streamKey: '' }, tiktok: { enabled: false, serverUrl: '', streamKey: '' } },
    adBanner: { title: 'TIVO SHOP', subtitle: '၂၄ နာရီ စိန်နှင့် UC တိုက်ရိုက်ဝယ်ယူနိုင်ပါသည်', ctaText: 'အခုဝယ်မည်', ctaUrl: '/' },
    updatedAt: new Date().toISOString(),
  },
  tournaments: [], registrations: [], wagers: [], wagerRequests: [], orders: [], deposits: [], suspiciousQueue: [],
  users: [], sessions: [], pushSubscriptions: [], supportThreads: [], comments: [], reports: [], bans: [],
  appeals: [],
  mediaFiles: {},
  appConfig: { googleClientId: '' },
  paymentConfig: { allBanksEnabled: true },
  vapidKeys: null,
  aiConfig: {
    enabled: true,
    visionEnabled: true,
    supportAutoReply: true,
    adminCopilot: true,
    orderLookup: true,
    voiceEnabled: true,
    voiceRate: 1.0,
    voicePitch: 1.0,
    customKnowledge: '',
  },
  appUpdate: {
    enabled: false,
    releaseId: 'REL-4300',
    latestVersion: '43.0.0',
    title: 'TIVO SHOP v43.0.0',
    changelog: '• ဂိမ်းနှင့် AI ဝန်ဆောင်မှုအသစ်များ\n• စွမ်းဆောင်ရည်နှင့် မိုဘိုင်းမျက်နှာပြင် အဆင့်မြှင့်တင်မှု',
    forceUpdate: false,
    targetMode: 'all',
    targetUserIds: [],
    apkUrl: '/api/app-apk',
    publishedAt: new Date().toISOString(),
  },
  studioUpdate: {
    enabled: false,
    releaseId: 'SREL-4300',
    latestVersion: '43.0.0',
    title: 'TIVO STUDIO v43.0.0',
    changelog: '• Live Studio အဆင့်မြှင့်တင်မှုများ\n• HD WebRTC နှင့် Floating CM စွမ်းဆောင်ရည် မြှင့်တင်ခြင်း',
    forceUpdate: false,
    targetMode: 'all',
    targetUserIds: [],
    apkUrl: '/api/studio-apk',
    publishedAt: new Date().toISOString(),
  }, promoAds: [
    {
      id: 'ad-official-tivo-v33',
      mediaType: 'video',
      mediaUrl: '/assets/videos/tivo-official-ad.mp4',
      posterUrl: '/assets/images/og-banner.png?v=450',
      badge: 'SPONSORED',
      title: 'Official Platform Spotlight',
      subtitle: 'Official Digital Store & Live Broadcast Experience',
      appIconUrl: '/assets/images/studio-logo.png?v=450',
      ctaLabel: 'Open Website',
      ctaUrl: '/studio.html',
      fileUrl: '/api/studio-apk',
      fileName: 'TIVO-STUDIO.apk',
      fileLabel: 'Download App (APK)',
      showPlayStoreEndCard: true,
      placement: 'store',
      active: true,
      createdAt: new Date().toISOString(),
    },
  ],
  adConfig: { enabled: true, showInStore: true, showInStudio: true, showInLive: false, showInArena: false, autoPlayMuted: true },
  countryPolicy: { enabled: false, mode: 'allow_all_except_banned', scope: 'both', bannedCountries: [], blockMessage: 'TIVO Service is currently unavailable in your country/region.' },
  highlights: [], liveRooms: [], streamerKeys: [], verificationRequests: [], studioAccounts: [], studioSessions: [], studioBans: [], studioAppeals: [], channelFollowers: {}, studioConfig: { accessMode: 'open', allowUserHighlights: true, maxConcurrentLives: 20, bannedStreamerIds: [] }, systemLogs: [],
};

let db = dbStore.loadLocalDB(DEFAULT_DB);
function saveDB() { dbStore.saveDB(db); }
function syncVapidWithDb() {
  pushService.initPush(db.vapidKeys || null, (keys) => {
    if (!db.vapidKeys || db.vapidKeys.publicKey !== keys.publicKey) {
      db.vapidKeys = keys;
      saveDB();
    }
  });
}
syncVapidWithDb();
dbStore.initCloudSync(db, DEFAULT_DB, (cloudDb) => {
  db = cloudDb;
  syncVapidWithDb();
  setTimeout(() => purgeDeadStudioRooms('cloud-sync'), 800);
});

const FESTIVAL_THEMES = {
  jan_newyear:      { id: 'jan_newyear',      month: 1,  name: 'နှစ်သစ်ကူး (New Year)',        short: 'New Year',     badge: String(new Date().getFullYear()), particle: 'fireworks', accent: '#FACC15', accent2: '#38BDF8', btnGrad: 'linear-gradient(135deg,#F59E0B 0%,#2563EB 100%)', btnGlow: 'rgba(250,204,21,0.38)', banner: `Happy New Year ${new Date().getFullYear()}` },
  feb_union:        { id: 'feb_union',        month: 2,  name: 'ဖေဖော်ဝါရီ & Valentine',        short: 'Valentine',    badge: 'LOVE',         particle: 'hearts',    accent: '#F43F5E', accent2: '#FB7185', btnGrad: 'linear-gradient(135deg,#F43F5E 0%,#DB2777 100%)', btnGlow: 'rgba(244,63,94,0.40)', banner: 'Valentine & Union Special' },
  mar_tabaung:      { id: 'mar_tabaung',      month: 3,  name: 'တပေါင်းလပြည့် (Tabaung)',       short: 'Tabaung',      badge: 'TABAUNG',      particle: 'blossom',   accent: '#F59E0B', accent2: '#FDE047', btnGrad: 'linear-gradient(135deg,#F59E0B 0%,#D97706 100%)', btnGlow: 'rgba(245,158,11,0.38)', banner: 'Tabaung Golden Festival' },
  apr_thingyan:     { id: 'apr_thingyan',     month: 4,  name: 'သင်္ကြန် / Songkran',           short: 'Thingyan',     badge: 'WATER FEST',   particle: 'thingyan',  accent: '#06B6D4', accent2: '#FACC15', btnGrad: 'linear-gradient(135deg,#06B6D4 0%,#0284C7 100%)', btnGlow: 'rgba(6,182,212,0.42)', banner: 'Thingyan & Songkran Water Festival' },
  may_kason:        { id: 'may_kason',        month: 5,  name: 'ကဆုန်လပြည့် (Vesak)',          short: 'Kason',        badge: 'VESAK',        particle: 'leaves',    accent: '#10B981', accent2: '#34D399', btnGrad: 'linear-gradient(135deg,#10B981 0%,#059669 100%)', btnGlow: 'rgba(16,185,129,0.38)', banner: 'Kason & Vesak Festival' },
  jun_monsoon:      { id: 'jun_monsoon',      month: 6,  name: 'မိုးဦးရာသီ (Monsoon)',         short: 'Monsoon',      badge: 'MONSOON',      particle: 'rain',      accent: '#38BDF8', accent2: '#6366F1', btnGrad: 'linear-gradient(135deg,#0EA5E9 0%,#4F46E5 100%)', btnGlow: 'rgba(56,189,248,0.38)', banner: 'Monsoon Esports Season' },
  jul_waso:         { id: 'jul_waso',         month: 7,  name: 'ဝါဆိုလပြည့် (Waso)',           short: 'Waso',         badge: 'WASO',         particle: 'lotus',     accent: '#F59E0B', accent2: '#EC4899', btnGrad: 'linear-gradient(135deg,#D97706 0%,#BE185D 100%)', btnGlow: 'rgba(236,72,153,0.36)', banner: 'Waso Full Moon Festival' },
  aug_esports:      { id: 'aug_esports',      month: 8,  name: 'Esports Cyber Neon',             short: 'Cyber Neon',   badge: 'ESPORTS',      particle: 'neon',      accent: '#8B5CF6', accent2: '#06B6D4', btnGrad: 'linear-gradient(135deg,#7C3AED 0%,#0891B2 100%)', btnGlow: 'rgba(139,92,246,0.42)', banner: 'Global Esports Cyber Season' },
  sep_midautumn:    { id: 'sep_midautumn',    month: 9,  name: 'လပြည့်ကြယ်စင် (Mid-Autumn)',    short: 'Mid-Autumn',   badge: 'MID-AUTUMN',   particle: 'stars',     accent: '#818CF8', accent2: '#FDE047', btnGrad: 'linear-gradient(135deg,#4F46E5 0%,#D97706 100%)', btnGlow: 'rgba(129,140,248,0.40)', banner: 'Mid-Autumn Moon Festival' },
  oct_thadingyut:   { id: 'oct_thadingyut',   month: 10, name: 'သီတင်းကျွတ် မီးထွန်းပွဲတော်',   short: 'Thadingyut',   badge: 'LIGHTS',       particle: 'lanterns',  accent: '#F97316', accent2: '#FACC15', btnGrad: 'linear-gradient(135deg,#EA580C 0%,#CA8A04 100%)', btnGlow: 'rgba(249,115,22,0.42)', banner: 'Thadingyut Festival of Lights' },
  nov_tazaungdaing: { id: 'nov_tazaungdaing', month: 11, name: 'တန်ဆောင်တိုင် မီးပုံးပျံ',      short: 'Tazaungdaing', badge: 'LANTERN',      particle: 'balloons',  accent: '#FB923C', accent2: '#FDE047', btnGrad: 'linear-gradient(135deg,#F97316 0%,#E11D48 100%)', btnGlow: 'rgba(251,146,60,0.40)', banner: 'Tazaungdaing Sky Lantern Festival' },
  dec_christmas:    { id: 'dec_christmas',    month: 12, name: 'ခရစ်စမတ် & ဆောင်းရာသီ',        short: 'Christmas',    badge: 'XMAS',         particle: 'christmas', accent: '#EF4444', accent2: '#10B981', btnGrad: 'linear-gradient(135deg,#DC2626 0%,#059669 100%)', btnGlow: 'rgba(239,68,68,0.40)', banner: 'Merry Christmas & Winter Festival' },
  sp_halloween:     { id: 'sp_halloween',     month: 10, name: 'Halloween Special (Oct 31)',     short: 'Halloween',    badge: 'OCT 31',       particle: 'neon',      accent: '#F97316', accent2: '#A855F7', btnGrad: 'linear-gradient(135deg,#EA580C 0%,#7E22CE 100%)', btnGlow: 'rgba(168,85,247,0.45)', banner: 'Halloween Night Special' },
  sp_1111_sale:     { id: 'sp_1111_sale',     month: 11, name: '11.11 Global Mega Festival',     short: '11.11 Mega',   badge: '11.11',        particle: 'fireworks', accent: '#EC4899', accent2: '#38BDF8', btnGrad: 'linear-gradient(135deg,#EC4899 0%,#2563EB 100%)', btnGlow: 'rgba(236,72,153,0.45)', banner: '11.11 Global Mega Festival' },
  sp_newyear_eve:   { id: 'sp_newyear_eve',   month: 12, name: 'New Year Eve Countdown (Dec 31)',short: 'NYE',          badge: 'DEC 31',       particle: 'fireworks', accent: '#FACC15', accent2: '#EC4899', btnGrad: 'linear-gradient(135deg,#EAB308 0%,#DB2777 100%)', btnGlow: 'rgba(250,204,21,0.45)', banner: 'New Year Countdown Celebration' },
};

const MONTH_TO_FESTIVAL = ['jan_newyear', 'feb_union', 'mar_tabaung', 'apr_thingyan', 'may_kason', 'jun_monsoon', 'jul_waso', 'aug_esports', 'sep_midautumn', 'oct_thadingyut', 'nov_tazaungdaing', 'dec_christmas'];

function resolveFestivalById(id) {
  return FESTIVAL_THEMES[id] || FESTIVAL_THEMES[MONTH_TO_FESTIVAL[new Date().getMonth()]] || FESTIVAL_THEMES.dec_christmas;
}

function detectAutoFestivalByDate(now = new Date()) {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (m === 1 && d <= 3) return FESTIVAL_THEMES.jan_newyear;
  if (m === 2 && d >= 12 && d <= 15) return FESTIVAL_THEMES.feb_union;
  if (m === 4 && d >= 12 && d <= 17) return FESTIVAL_THEMES.apr_thingyan;
  if (m === 10 && d >= 29 && d <= 31) return FESTIVAL_THEMES.sp_halloween;
  if (m === 11 && d >= 10 && d <= 12) return FESTIVAL_THEMES.sp_1111_sale;
  if (m === 12 && d === 31) return FESTIVAL_THEMES.sp_newyear_eve;
  if (m === 12 && d >= 22 && d <= 26) return FESTIVAL_THEMES.dec_christmas;
  return FESTIVAL_THEMES[MONTH_TO_FESTIVAL[now.getMonth()]] || FESTIVAL_THEMES.dec_christmas;
}

function getEffectiveSeason(userId = '') {
  const cfg = db.seasonConfig || DEFAULT_DB.seasonConfig;
  const overrides = cfg.userOverrides && typeof cfg.userOverrides === 'object' ? cfg.userOverrides : {};
  if (userId && overrides[userId]) {
    const f = resolveFestivalById(overrides[userId]);
    return { ...f, autoMode: false, isPersonalOverride: true };
  }
  if (cfg.autoMode !== false) {
    return { ...detectAutoFestivalByDate(new Date()), autoMode: true, isPersonalOverride: false };
  }
  const f = resolveFestivalById(cfg.id);
  return { ...f, autoMode: false, isPersonalOverride: false };
}

function isBankAvailable(bank) {
  if (!bank) return false;
  if (db.paymentConfig && db.paymentConfig.allBanksEnabled === false) return false;
  return bank.enabled !== false;
}

function generateUniqueRegCode() {
  const used = new Set((db.registrations || []).map((r) => String(r.regCode || '')).filter((c) => /^\d{4}$/.test(c)));
  for (let i = 0; i < 600; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!used.has(code)) return code;
  }
  for (let n = 1000; n <= 9999; n++) {
    const code = String(n);
    if (!used.has(code)) return code;
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

const VALID_REACTIONS = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];
function computeReactionSummary(target) {
  const counts = { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 };
  const map = target?.userReactions && typeof target.userReactions === 'object' ? target.userReactions : {};
  let total = 0;
  for (const val of Object.values(map)) { if (counts[val] !== undefined) { counts[val] += 1; total += 1; } }
  target.reactions = counts; target.likes = total;
  return { likes: total, reactions: counts };
}
function stripRawUrls(text, fallback = '') {
  const cleaned = String(text || '').replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim();
  return cleaned || fallback;
}
function addLog(level, event) {
  db.systemLogs = db.systemLogs || [];
  db.systemLogs.unshift({ id: `log-${Date.now()}-${Math.floor(Math.random() * 999)}`, level, event, createdAt: new Date().toISOString() });
  if (db.systemLogs.length > 250) db.systemLogs = db.systemLogs.slice(0, 250);
}
function saveBase64Media(base64Str, prefix) {
  if (!base64Str || !base64Str.startsWith('data:')) return null;
  const match = base64Str.match(/^data:(image|video)\/(png|jpeg|jpg|webp|gif|avif|svg\+xml|mp4|webm|quicktime);base64,(.+)$/i);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  let ext = match[2].toLowerCase().replace('+xml', '');
  if (ext === 'jpeg') ext = 'jpg';
  if (ext === 'quicktime') ext = 'mov';
  const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
  const buf = Buffer.from(match[3], 'base64');
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf);
  if (kind === 'image' && buf.length <= 650 * 1024) {
    db.mediaFiles = db.mediaFiles || {};
    db.mediaFiles[filename] = base64Str;
    const keys = Object.keys(db.mediaFiles);
    while (keys.length > 160) {
      const oldest = keys.shift();
      delete db.mediaFiles[oldest];
    }
  }
  return { kind, url: `/uploads/${filename}` };
}
function saveMediaBatch(arr, prefix, kindFilter, maxCount) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const item of arr.slice(0, maxCount)) {
    if (typeof item === 'string' && item.startsWith('/uploads/')) { out.push(item); continue; }
    if (typeof item === 'string' && item.startsWith(`data:${kindFilter}/`)) {
      const r = saveBase64Media(item, prefix);
      if (r && r.url) out.push(r.url);
    }
  }
  return out;
}
function saveBase64Image(base64Str, prefix) {
  if (!base64Str || !base64Str.startsWith('data:image/')) return null;
  const res = saveBase64Media(base64Str, prefix);
  return res ? res.url : null;
}
function calcFinalPrice(pkg) {
  const base = Math.max(0, Number(pkg.priceMmk) || 0);
  const disc = Math.min(80, Math.max(0, Number(pkg.discountPct) || 0));
  return Math.round(base * (1 - disc / 100));
}
let cachedManifest = null;
let cachedManifestAt = 0;
function getFreshManifest() {
  const now = Date.now();
  if (!cachedManifest || now - cachedManifestAt > 15000) {
    cachedManifest = loadManifest();
    cachedManifestAt = now;
  }
  return cachedManifest;
}

function withAssetVersion(url, v, overrideKey = '') {
  if (!url || !url.startsWith('/assets/')) return url;
  const manifest = getFreshManifest();
  const cleanPath = url.split('?')[0];
  const baseKey = overrideKey || path.basename(cleanPath, path.extname(cleanPath));
  const officialEntry = manifest?.items?.[baseKey];
  const resolved = (officialEntry && officialEntry.status === 'official_real' && officialEntry.urlPath)
    ? officialEntry.urlPath
    : cleanPath;
  const ver = v || manifest?.version || '145';
  return `${resolved}${resolved.includes('?') ? '&' : '?'}v=${ver}`;
}
function normalizeSocialUrl(kind, raw) {
  let v = String(raw || '').trim().replace(/[\s\u200B\u200C\u200D\uFEFF]+/g, '');
  if (!v) return '';
  if (v.startsWith('@http://') || v.startsWith('@https://')) v = v.slice(1);
  if (/^tg:\/\//i.test(v)) return v;
  if (/^https?:\/\//i.test(v)) {
    // Normalize telegram.me / telegram.dog to standard https://t.me/ preserving +invite hashes!
    if (kind === 'telegram') {
      return v.replace(/^https?:\/\/(www\.)?(telegram\.me|telegram\.dog|t\.me)\//i, 'https://t.me/');
    }
    return v;
  }
  if (kind === 'viber' && /^viber:\/\//i.test(v)) return v;
  const clean = v.replace(/^@+/, '').replace(/^\/+/, '');
  if (kind === 'telegram') {
    if (/^(t\.me|telegram\.me|telegram\.dog)\//i.test(clean)) {
      return `https://t.me/${clean.replace(/^(t\.me|telegram\.me|telegram\.dog)\//i, '')}`;
    }
    if (clean.startsWith('+') || clean.startsWith('joinchat/')) return `https://t.me/${clean}`;
    return `https://t.me/${clean}`;
  }
  if (kind === 'tiktok') {
    if (/tiktok\.com/i.test(clean)) return `https://${clean}`;
    return `https://www.tiktok.com/@${clean}`;
  }
  if (kind === 'facebook') {
    if (/(facebook\.com|fb\.com|fb\.me)/i.test(clean)) return `https://${clean}`;
    return `https://www.facebook.com/${clean}`;
  }
  if (kind === 'messenger') {
    if (/(m\.me|messenger\.com)/i.test(clean)) return `https://${clean}`;
    return `https://m.me/${clean}`;
  }
  if (kind === 'youtube') {
    if (/(youtube\.com|youtu\.be)/i.test(clean)) return `https://${clean}`;
    return `https://www.youtube.com/@${clean}`;
  }
  if (kind === 'viber') {
    if (/viber\.com/i.test(clean)) return `https://${clean}`;
    return `https://invite.viber.com/${clean}`;
  }
  return `https://${clean}`;
}
function getNormalizedSocialPayload(v) {
  const ver = v || loadManifest().version || 174;
  const src = db.socialLinks || {};
  const socialUrls = {};
  ['facebook', 'tiktok', 'telegram', 'messenger', 'youtube', 'viber'].forEach((k) => {
    socialUrls[k] = normalizeSocialUrl(k, src[k] || '');
  });
  const socialLogos = {
    facebook: withAssetVersion('/assets/images/social-facebook.svg', ver),
    tiktok: withAssetVersion('/assets/images/social-tiktok.svg', ver),
    telegram: withAssetVersion('/assets/images/social-telegram.svg', ver),
    messenger: withAssetVersion('/assets/images/social-messenger.svg', ver),
    youtube: withAssetVersion('/assets/images/social-youtube.svg', ver),
    viber: withAssetVersion('/assets/images/social-viber.svg', ver),
  };
  return { socialUrls, socialLogos };
}
function sanitizeUser(u) {
  if (!u) return null;
  return {
    userId: u.userId, name: u.name, email: u.email || '', phone: u.phone || '',
    avatar: u.avatar || '/assets/images/tivo-logo.png', provider: u.provider || 'email',
    mlbbId: u.mlbbId || '', mlbbServer: u.mlbbServer || '', pubgId: u.pubgId || '', ffId: u.ffId || '',
    lang: u.lang || 'my', walletBalanceMmk: Number(u.walletBalanceMmk || 0),
    walletHistory: (u.walletHistory || []).slice(0, 40), inbox: (u.inbox || []).slice(0, 40),
    notifyPrefs: u.notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true },
    ban: getActiveBan(u.userId) || null,
    latestAppeal: (db.appeals || []).find((a) => a.userId === u.userId) || null,
    createdAt: u.createdAt, lastLoginAt: u.lastLoginAt,
      verified: Boolean(u.verified || u.userVerified || u.studioVerified),
    userVerified: Boolean(u.userVerified || (u.verified && !u.studioVerified)),
    userVerifiedCode: u.userVerifiedCode || '',
    studioVerified: Boolean(u.studioVerified),
    studioVerifiedCode: u.studioVerifiedCode || '',
    studioVerifiedCategory: u.studioVerifiedCategory || u.verifiedCategory || '',
    securityShieldActive: Boolean(u.userVerified || u.studioVerified || u.verified),
    verifiedCategory: u.verifiedCategory || u.studioVerifiedCategory || '',
    studioBio: u.studioBio || '',
    completedLives: Number(u.liveStats?.completedLives || 0),
  };
}
function createSessionForUser(user) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.sessions = (db.sessions || []).filter((s) => new Date(s.expiresAt).getTime() > Date.now());
  db.sessions.push({ token, userId: user.userId, expiresAt, createdAt: new Date().toISOString() });
  user.lastLoginAt = new Date().toISOString();
  saveDB();
  return token;
}
function getAuthUser(req) {
  const hdr = String(req.headers.authorization || '');
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : String(req.query.token || '').trim();
  if (!token) return null;
  const sess = (db.sessions || []).find((s) => s.token === token && new Date(s.expiresAt).getTime() > Date.now());
  if (!sess) return null;
  return (db.users || []).find((u) => u.userId === sess.userId) || null;
}
function requireAuth(req, res, next) {
  const u = getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ရောက်ရန် လိုအပ်ပါသည်။' });
  const activeBan = getActiveBan(u.userId);
  const allowWhileBanned = req.path === '/api/auth/me' || req.path.startsWith('/api/support') || req.path.startsWith('/api/appeals') || req.path === '/api/notifications';
  if (activeBan && !allowWhileBanned && req.method !== 'GET') {
    const expTxt = activeBan.permanent ? 'အမြဲတမ်း Block ထားပါသည်' : `ယာယီ Block (${new Date(activeBan.expiresAt).toLocaleString()} အထိ)`;
    return res.status(403).json({ ok: false, banned: true, ban: activeBan, error: `သင့်အကောင့်ကို TIVO လုံခြုံရေးစနစ်မှ ${expTxt} — အကြောင်းပြချက်: ${activeBan.reason || 'Rule violation'}` });
  }
  req.authUser = u;
  next();
}
function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin || req.body?.pin;
  const remote = req.headers['x-remote-token'] || req.query.remoteToken || req.body?.remoteToken;
  if (String(pin) === String(ADMIN_PIN) || (remote && String(remote).toUpperCase() === String(db.remotePairToken).toUpperCase())) return next();
  return res.status(401).json({ ok: false, error: 'Admin PIN မမှန်ကန်ပါ။' });
}
async function translateTextSimple(text, targetLang) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  try {
    const tl = targetLang === 'my' ? 'my' : targetLang === 'th' ? 'th' : 'en';
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(clean)}`;
    const ctrl = new AbortController();
    const tmr = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(tmr);
    if (!res.ok) return clean;
    const data = await res.json();
    const out = Array.isArray(data?.[0]) ? data[0].map((seg) => seg?.[0] || '').join('') : '';
    return out.trim() || clean;
  } catch (_) {
    return clean;
  }
}

async function buildNotificationTranslations(title, body) {
  const langs = ['my', 'en', 'th', 'zh', 'ja', 'ko', 'vi', 'id', 'ms', 'hi', 'es', 'fr'];
  const translations = {};
  await Promise.all(langs.map(async (lg) => {
    const [tTr, bTr] = await Promise.all([
      translateTextSimple(title, lg),
      translateTextSimple(body, lg),
    ]);
    translations[lg] = { title: tTr || title, body: bTr || body };
  }));
  return translations;
}

function pushToUserInbox(targetUserId, item) {
  const entry = {
    id: `inb-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    title: item.title || 'TIVO SHOP', body: item.body || '',
    url: item.url || '/', externalUrl: item.externalUrl || '',
    type: item.type || 'info', translations: item.translations || null, read: false, createdAt: new Date().toISOString(),
  };
  let count = 0;
  const targets = targetUserId ? (db.users || []).filter((u) => u.userId === targetUserId) : (db.users || []);
  targets.forEach((u) => {
    u.inbox = u.inbox || [];
    u.inbox.unshift(entry);
    if (u.inbox.length > 60) u.inbox = u.inbox.slice(0, 60);
    count += 1;
    io.emit(`inbox:${u.userId}`, entry);
  });
  saveDB();
  return count;
}
async function notifyUsersPush({ eventType, prefKey = 'enabled', targetUserId = null, ctx = {}, url = '/', externalUrl = '' }) {
  const subs = (db.pushSubscriptions || []).filter((s) => {
    if (s.role === 'admin') return false;
    if (targetUserId && s.userId !== targetUserId) return false;
    if (s.prefs && s.prefs.enabled === false) return false;
    if (prefKey && prefKey !== 'enabled' && s.prefs && s.prefs[prefKey] === false) return false;
    return true;
  });
  return pushService.sendPushToSubscriptions(
    subs,
    (subRec) => pushService.buildLocalizedPayload(eventType, subRec.lang || 'my', ctx, url, `${eventType}-${Date.now()}`, externalUrl),
    (dead) => { db.pushSubscriptions = (db.pushSubscriptions || []).filter((x) => x.subscription?.endpoint !== dead); saveDB(); }
  );
}
async function notifyAdminsPush({ title, body, url = '/admin.html' }) {
  const subs = (db.pushSubscriptions || []).filter((s) => s.role === 'admin');
  return pushService.sendPushToSubscriptions(
    subs,
    () => JSON.stringify({ title, body, url, icon: '/assets/images/tivo-logo.png', badge: '/assets/images/tivo-logo.png', tag: `adm-${Date.now()}`, requireInteraction: true }),
    (dead) => { db.pushSubscriptions = (db.pushSubscriptions || []).filter((x) => x.subscription?.endpoint !== dead); saveDB(); }
  );
}
function getActiveBan(userId) {
  if (!userId) return null;
  const now = Date.now();
  return (db.bans || []).find((x) => x.userId === userId && (x.permanent || (x.expiresAt && new Date(x.expiresAt).getTime() > now))) || null;
}
function containsAbuse(txt) {
  const low = String(txt || '').toLowerCase();
  return ['fuck', 'shit', 'bitch', 'scam', 'လီး', 'စောက်', 'ခွေးမသား'].some((w) => low.includes(w));
}

// AUTO-END LIVE MONITOR
const liveMonitor = liveStatusMonitor.startMonitor({
  getDb: () => db,
  intervalMs: 45000,
  onAutoEndRegular: (reason) => {
    db.regularLive.isLive = false; db.regularLive.youtubeUrl = ''; db.regularLive.facebookUrl = ''; db.regularLive.tiktokUrl = '';
    db.regularLive.lastProbeStatus = 'auto_ended'; db.regularLive.updatedAt = new Date().toISOString();
    addLog('INFO', `Regular Live auto-removed after external stream ended (${reason})`);
    saveDB();
    const safe = { ...db.regularLive }; delete safe.userReactions;
    io.emit('regular-live:updated', safe);
    io.emit('admin:live-auto-ended', { channel: 'regular', reason });
  },
  onAutoEndRoom: (roomId, reason) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm) return;
    db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== roomId);
    saveDB();
    broadcastLiveRooms();
    io.emit('live:room-ended', { roomId, reason });
    addLog('INFO', `Auto-ended & removed Live Room ${rm.title} (${reason})`);
  },
  onAutoEndTournament: (reason) => {
    db.liveMatch.isLive = false; db.liveMatch.streamUrl = ''; db.liveMatch.streamSources = { youtube: '', facebook: '', tiktok: '', hls: '' };
    db.liveMatch.lastProbeStatus = 'auto_ended'; db.liveMatch.updatedAt = new Date().toISOString();
    addLog('INFO', `Tournament Live auto-removed after external stream ended (${reason})`);
    saveDB();
    const safe = { ...db.liveMatch }; delete safe.multistream; delete safe.userReactions;
    io.emit('live:match-updated', safe);
    io.emit('admin:live-auto-ended', { channel: 'tournament', reason });
  },
});

app.post('/api/admin/upload-media', requireAdmin, (req, res) => {
  const saved = saveBase64Media(req.body?.mediaBase64, req.body?.prefix || 'media');
  if (!saved) return res.status(400).json({ ok: false, error: 'ပုံ သို့မဟုတ် ဗီဒီယိုဖိုင် မမှန်ကန်ပါ။' });
  res.json({ ok: true, ...saved });
});


app.post('/api/upload-user-media', requireAuth, (req, res) => {
  const saved = saveBase64Media(req.body?.mediaBase64, req.body?.prefix || 'usr-media');
  if (!saved) return res.status(400).json({ ok: false, error: 'ပုံ သို့မဟုတ် ဗီဒီယိုဖိုင် မမှန်ကန်ပါ။' });
  res.json({ ok: true, ...saved });
});


function getAiIntelState() {
  db.aiIntelligence = { totalChats: 0, learnedFacts: [], topicCounts: {}, activeModel: 'tivo-adaptive-core', ...(db.aiIntelligence || {}) };
  if (!Array.isArray(db.aiIntelligence.learnedFacts)) db.aiIntelligence.learnedFacts = [];
  if (!db.aiIntelligence.topicCounts || typeof db.aiIntelligence.topicCounts !== 'object') db.aiIntelligence.topicCounts = {};
  return db.aiIntelligence;
}
function getAiMaturityLevel(n) {
  const c = Number(n || 0);
  if (c >= 500) return { level: 5, label: 'Master Adaptive AI (Tier 5)' };
  if (c >= 200) return { level: 4, label: 'Expert Intelligence (Tier 4)' };
  if (c >= 80) return { level: 3, label: 'Advanced Learning (Tier 3)' };
  if (c >= 25) return { level: 2, label: 'Growing Intelligence (Tier 2)' };
  return { level: 1, label: 'Active Adaptive AI (Tier 1)' };
}
function buildAdaptiveAiMemoryStr() {
  const st = getAiIntelState();
  const top = Object.entries(st.topicCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}(${v})`).join(', ');
  const facts = st.learnedFacts.slice(0, 14).map((f) => `- ${f.text}`).join('\n');
  return [top ? `Frequent Topics: ${top}` : '', facts].filter(Boolean).join('\n');
}
function recordAiInteraction(userText, page = 'store', modelUsed = '') {
  const st = getAiIntelState();
  st.totalChats = Number(st.totalChats || 0) + 1;
  if (modelUsed) st.activeModel = String(modelUsed).slice(0, 80);
  const q = String(userText || '').toLowerCase();
  [['live_studio', /(live|studio|camera|chroma|dual|stream|လွှင့်)/i], ['topup_prices', /(diamond|uc|price|စိန်|ဈေး|ဝယ်)/i], ['payments_wallet', /(kbz|wave|aya|bank|wallet|deposit|ငွေဖြည့်)/i], ['tournaments_wagers', /(tournament|wager|ပြိုင်ပွဲ|ကြေးပွဲ)/i]].forEach(([k, rx]) => { if (rx.test(q)) st.topicCounts[k] = (Number(st.topicCounts[k]) || 0) + 1; });
  st.lastUpdatedAt = new Date().toISOString();
  if (st.totalChats % 3 === 0) saveDB();
}

app.get('/api/season', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authU = getAuthUser(req);
  const uid = authU ? authU.userId : '';
  const appKind = String(req.query?.app || 'user').toLowerCase() === 'studio' ? 'studio' : 'user';
  const scope = String(db.seasonConfig?.targetScope || 'both');
  const enabledForApp = scope === 'both' || scope === appKind;
  res.json({ ok: true, enabledForApp, targetScope: scope, season: enabledForApp ? getEffectiveSeason(uid) : null, catalog: Object.values(FESTIVAL_THEMES) });
});

app.post('/api/admin/season', requireAdmin, (req, res) => {
  const { autoMode, id = 'dec_christmas', targetMode = 'all', targetUserIds = [], clearOverrides = false, targetScope } = req.body || {};
  db.seasonConfig = { autoMode: true, id: 'dec_christmas', userOverrides: {}, ...(db.seasonConfig || {}) };
  if (!db.seasonConfig.userOverrides || typeof db.seasonConfig.userOverrides !== 'object') db.seasonConfig.userOverrides = {};
  if (['both', 'user', 'studio'].includes(targetScope)) db.seasonConfig.targetScope = targetScope;

  if (targetMode === 'selected') {
    const uids = [...new Set((Array.isArray(targetUserIds) ? targetUserIds : []).map((x) => String(x || '').trim()).filter(Boolean))];
    if (!uids.length) return res.status(400).json({ ok: false, error: 'Theme ပြောင်းပေးမည့် အသုံးပြုသူ အနည်းဆုံး ၁ ဦး ရွေးပါ' });
    if (autoMode === true) {
      uids.forEach((uid) => { delete db.seasonConfig.userOverrides[uid]; });
    } else {
      const f = resolveFestivalById(id);
      uids.forEach((uid) => { db.seasonConfig.userOverrides[uid] = f.id; });
    }
    db.seasonConfig.updatedAt = new Date().toISOString();
    saveDB();
    const effGlobal = getEffectiveSeason();
    io.emit('season:updated', { globalSeason: effGlobal, userOverrides: db.seasonConfig.userOverrides, themes: FESTIVAL_THEMES });
    return res.json({ ok: true, season: effGlobal, userOverrides: db.seasonConfig.userOverrides });
  }

  if (autoMode === true) {
    db.seasonConfig.autoMode = true;
    if (clearOverrides) db.seasonConfig.userOverrides = {};
  } else {
    const f = resolveFestivalById(id);
    db.seasonConfig.autoMode = false;
    db.seasonConfig.id = f.id;
    if (clearOverrides) db.seasonConfig.userOverrides = {};
  }
  db.seasonConfig.updatedAt = new Date().toISOString();
  saveDB();
  const eff = getEffectiveSeason();
  io.emit('season:updated', { globalSeason: eff, userOverrides: db.seasonConfig.userOverrides, themes: FESTIVAL_THEMES });
  addLog('INFO', `Admin updated Festival Theme -> ${eff.name} (auto=${eff.autoMode})`);
  res.json({ ok: true, season: eff, userOverrides: db.seasonConfig.userOverrides });
});


app.get('/api/assets/manifest', (req, res) => {
  const m = getFreshManifest();
  const map = {};
  Object.entries(m.items || {}).forEach(([k, val]) => {
    if (val && val.urlPath) {
      map[k] = `${val.urlPath}${val.urlPath.includes('?') ? '&' : '?'}v=${m.version || 145}`;
    }
  });
  const mlbbHeroes = loadMlbbHeroCatalog().map((h) => ({ ...h, image: withAssetVersion(h.image, m.version || 171) }));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, version: m.version || 171, syncedCount: m.syncedCount || 0, totalCount: m.totalCount || OFFICIAL_ITEMS.length, map, items: m.items || {}, mlbbHeroes });
});

app.post('/api/admin/sync-official-assets', requireAdmin, async (req, res) => {
  try {
    const out = await syncAllOfficialAssets();
    cachedManifest = loadManifest();
    cachedManifestAt = Date.now();
    addLog('INFO', `Official assets synced: ${out.syncedCount}/${out.totalCount}`);
    io.emit('assets:updated', out);
    res.json({ ok: true, ...out });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});


// SITE-WIDE CONTEXTUAL TIVO AI ASSISTANT (USER ALL SCREENS + ADMIN COPILOT)

// REAL MULTI-LANGUAGE SERVER TTS AUDIO ENGINE (BURMESE / THAI / ENGLISH MP3)
function splitTtsChunks(rawText, maxLen = 155) {
  const clean = String(rawText || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`#>~•|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 720);
  if (!clean) return [];
  const sentences = clean.split(/(?<=[။.!?\n])\s*/).filter(Boolean);
  const chunks = [];
  let buf = '';
  for (const seg of sentences) {
    if (seg.length > maxLen) {
      if (buf) { chunks.push(buf.trim()); buf = ''; }
      // Split long Burmese/Thai/English string cleanly into <= maxLen slices
      let rest = seg;
      while (rest.length > maxLen) {
        let cut = rest.lastIndexOf(' ', maxLen);
        if (cut < Math.floor(maxLen * 0.45)) cut = maxLen;
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) buf = rest;
    } else if ((buf ? buf.length + 1 : 0) + seg.length <= maxLen) {
      buf = buf ? `${buf} ${seg}` : seg;
    } else {
      if (buf) chunks.push(buf.trim());
      buf = seg;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.slice(0, 6);
}

app.post('/api/ai/tts', requireAuth, async (req, res) => {
  try {
    if (db.aiConfig?.voiceEnabled === false) {
      return res.status(403).json({ ok: false, error: 'AI Voice စနစ်ကို ပိတ်ထားပါသည်။' });
    }
    const rawText = String(req.body?.text || '').trim();
    const chunks = splitTtsChunks(rawText, 155);
    if (!chunks.length) return res.status(400).json({ ok: false, error: 'စာသားမရှိပါ' });

    const reqLang = String(req.body?.lang || '').toLowerCase();
    const detectTtsLang = (txt, fb) => {
      if (/[\u1000-\u109F]/.test(txt)) return 'my';
      if (/[\u0E00-\u0E7F]/.test(txt)) return 'th';
      if (/[\u3040-\u30FF]/.test(txt)) return 'ja';
      if (/[\uAC00-\uD7AF]/.test(txt)) return 'ko';
      if (/[\u4E00-\u9FFF]/.test(txt)) return 'zh-CN';
      if (/[\u0900-\u097F]/.test(txt)) return 'hi';
      if (/[ăâđêôơưĂÂĐÊÔƠƯ]/.test(txt)) return 'vi';
      const map = { my: 'my', en: 'en', th: 'th', zh: 'zh-CN', ja: 'ja', ko: 'ko', vi: 'vi', id: 'id', ms: 'ms', hi: 'hi', es: 'es', fr: 'fr' };
      return map[fb] || 'en';
    };
    const tl = detectTtsLang(rawText, reqLang);

    const buffers = [];
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunk)}`;
      const upstream = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
      });
      if (!upstream.ok) throw new Error(`TTS upstream HTTP ${upstream.status}`);
      const ab = await upstream.arrayBuffer();
      if (ab.byteLength > 200) buffers.push(Buffer.from(ab));
    }
    if (!buffers.length) return res.status(502).json({ ok: false, error: 'အသံဖိုင် ထုတ်ယူမရပါ' });

    const finalMp3 = Buffer.concat(buffers);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(finalMp3.length));
    res.setHeader('Cache-Control', 'no-store');
    return res.send(finalMp3);
  } catch (e) {
    return res.status(502).json({ ok: false, error: e.message || 'TTS service error' });
  }
});

app.post('/api/ai/assist', requireAuth, async (req, res) => {
  const aiCfg = db.aiConfig || { enabled: true, visionEnabled: true, orderLookup: true, customKnowledge: '' };
  if (aiCfg.enabled === false) {
    return res.status(503).json({ ok: false, error: 'TIVO AI ဝန်ဆောင်မှုကို ယာယီပိတ်ထားပါသည်။' });
  }
  const { text = '', imageBase64 = '', page = 'store', lang = 'my', history = [], voiceMode = false } = req.body || {};
  const hasImg = String(imageBase64 || '').startsWith('data:image/');
  if (hasImg && aiCfg.visionEnabled === false) {
    return res.status(403).json({ ok: false, error: 'ပုံဖတ်စနစ်ကို ယာယီပိတ်ထားပါသည်။ စာသားဖြင့် မေးမြန်းနိုင်ပါသည်။' });
  }
  if (!String(text || '').trim() && !hasImg) {
    return res.status(400).json({ ok: false, error: 'မေးခွန်း သို့မဟုတ် ပုံ ထည့်ပါ။' });
  }
  const discountedPackages = [];
  const gamesCatalog = [];
  (db.games || []).filter((g) => g.active !== false).forEach((g) => {
    const samplePacks = (g.packages || []).slice(0, 4).map((p) => ({
      title: p.title, priceMmk: p.priceMmk, discountPct: p.discountPct || 0, finalPriceMmk: calcFinalPrice(p),
    }));
    gamesCatalog.push({ key: g.key, name: g.name, shortName: g.shortName, samplePacks });
    (g.packages || []).forEach((p) => {
      if (Number(p.discountPct || 0) > 0) {
        discountedPackages.push({ game: g.shortName, title: p.title, priceMmk: p.priceMmk, discountPct: p.discountPct, finalPriceMmk: calcFinalPrice(p) });
      }
    });
  });
  const { socialUrls, socialLogos } = getNormalizedSocialPayload();
  const activeTrns = (db.tournaments || []).filter((t) => t.active !== false);
  const openWagers = (db.wagers || []).filter((w) => w.status === 'OPEN').slice(0, 8);
  const uid = req.authUser.userId;
  const userOrders = aiCfg.orderLookup !== false ? (db.orders || []).filter((o) => o.userId === uid).slice(0, 6) : [];
  const userDeposits = aiCfg.orderLookup !== false ? (db.deposits || []).filter((d) => d.userId === uid).slice(0, 4) : [];
  const userRegistrations = aiCfg.orderLookup !== false ? (db.registrations || []).filter((r) => r.userId === uid).slice(0, 4) : [];
  const ctx = {
    userName: req.authUser.name,
    walletBalanceMmk: req.authUser.walletBalanceMmk || 0,
    gamesText: gamesCatalog.map((g) => g.shortName).join(', '),
    gamesCatalog,
    discountedPackages,
    banks: (db.banks || []).map((b) => ({ name: b.name, currency: b.currency || 'MMK', accountName: b.accountName, accountNumber: b.accountNumber })),
    exchangeRates: db.exchangeRates,
    socialLinks: socialUrls,
    tournaments: activeTrns,
    openWagers,
    openWagersCount: openWagers.length,
    liveStatus: {
      regLive: Boolean(db.regularLive?.isLive),
      regTitle: db.regularLive?.title || '',
      trnLive: Boolean(db.liveMatch?.isLive),
      trnTitle: db.liveMatch?.matchTitle || '',
      highlightsCount: (db.highlights || []).length,
    },
    userOrders,
    userDeposits,
    userRegistrations,
    orderLookupEnabled: aiCfg.orderLookup !== false,
    customKnowledge: aiCfg.customKnowledge || '',
  };
  try {
    const out = await groqAi.generateContextualAiReply({
      userText: String(text).trim().slice(0, 1000),
      imageBase64: hasImg ? imageBase64 : '',
      history: Array.isArray(history) ? history.slice(-6) : [],
      page: String(page || 'store'),
      userName: req.authUser.name,
      lang: ['my', 'en', 'th'].includes(lang) ? lang : (req.authUser.lang || 'my'),
      voiceMode: Boolean(voiceMode),
      ctx,
    }, getEnvRuntime());
    return res.json({ ok: true, reply: out.text, socialUrls, socialLogos });
  } catch (_) {
    return res.json({ ok: true, reply: 'TIVO AI မှ ကြိုဆိုပါတယ်။ စတိုး၊ ငွေဖြည့်နှင့် ပြိုင်ပွဲအကြောင်း မေးမြန်းနိုင်ပါသည်။', socialUrls, socialLogos });
  }
});

app.post('/api/admin/ai/generate', requireAdmin, async (req, res) => {
  if (db.aiConfig?.adminCopilot === false) {
    return res.status(403).json({ ok: false, error: 'Admin AI စာရေးအကူကို ပိတ်ထားပါသည်။ AI ထိန်းချုပ်မှုတွင် ပြန်ဖွင့်နိုင်သည်။' });
  }
  const { task = 'tournament_rules', gameKey = 'mlbb', context = '' } = req.body || {};
  const out = await groqAi.generateAdminDraft({ task, gameKey, context }, getEnvRuntime());
  res.json({ ok: true, text: out.text, provider: out.provider });
});

app.post('/api/admin/ai-config', requireAdmin, (req, res) => {
  const b = req.body || {};
  const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
  db.aiConfig = {
    enabled: typeof b.enabled === 'boolean' ? b.enabled : (db.aiConfig?.enabled !== false),
    visionEnabled: typeof b.visionEnabled === 'boolean' ? b.visionEnabled : (db.aiConfig?.visionEnabled !== false),
    supportAutoReply: typeof b.supportAutoReply === 'boolean' ? b.supportAutoReply : (db.aiConfig?.supportAutoReply !== false),
    adminCopilot: typeof b.adminCopilot === 'boolean' ? b.adminCopilot : (db.aiConfig?.adminCopilot !== false),
    orderLookup: typeof b.orderLookup === 'boolean' ? b.orderLookup : (db.aiConfig?.orderLookup !== false),
    voiceEnabled: typeof b.voiceEnabled === 'boolean' ? b.voiceEnabled : (db.aiConfig?.voiceEnabled !== false),
    voiceRate: clamp(b.voiceRate, 0.6, 1.8, Number(db.aiConfig?.voiceRate || 1.0)),
    voicePitch: clamp(b.voicePitch, 0.7, 1.4, Number(db.aiConfig?.voicePitch || 1.0)),
    customKnowledge: b.customKnowledge !== undefined ? String(b.customKnowledge).trim().slice(0, 3000) : (db.aiConfig?.customKnowledge || ''),
  };
  saveDB();
  const publicFlags = {
    enabled: db.aiConfig.enabled,
    visionEnabled: db.aiConfig.visionEnabled,
    orderLookup: db.aiConfig.orderLookup,
    voiceEnabled: db.aiConfig.voiceEnabled,
    voiceRate: db.aiConfig.voiceRate,
    voicePitch: db.aiConfig.voicePitch,
  };
  io.emit('ai:config-updated', publicFlags);
  addLog('INFO', `Admin updated AI Config (enabled=${db.aiConfig.enabled}, voice=${db.aiConfig.voiceEnabled}, rate=${db.aiConfig.voiceRate})`);
  res.json({ ok: true, aiConfig: db.aiConfig, aiFlags: publicFlags });
});



// OFFICIAL APP UPDATE & ZERO-404 SELF-HOSTED APK ENGINE
const LOCAL_APK_CANDIDATES = [
  path.join(__dirname, 'public', 'downloads', 'TIVO-SHOP.apk'),
  path.join(__dirname, 'public', 'downloads', 'TIVO-SHOP.apk'),
];

function getLocalApkMeta() {
  for (const p of LOCAL_APK_CANDIDATES) {
    try {
      if (fs.existsSync(p)) {
        const st = fs.statSync(p);
        if (st.size > 100 * 1024) {
          return { exists: true, filePath: p, sizeBytes: st.size, sizeMb: (st.size / (1024 * 1024)).toFixed(1), updatedAt: st.mtime.toISOString() };
        }
      }
    } catch (_) {}
  }
  return { exists: false, filePath: LOCAL_APK_CANDIDATES[0], sizeBytes: 0, sizeMb: '0', updatedAt: null };
}

const GH_RELEASE_APK_URL = String(process.env.APK_RELEASE_URL || 'https://github.com/yarsa2509-cell/tcg-game-shop/releases/latest/download/TIVO-SHOP.apk').trim();

async function probeRemoteApk() {
  try {
    const hdrs = {};
    if (process.env.GITHUB_TOKEN) hdrs.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const head = await fetch(GH_RELEASE_APK_URL, { method: 'HEAD', redirect: 'follow', headers: hdrs });
    if (head.ok) {
      const len = Number(head.headers.get('content-length') || 0);
      if (len > 100 * 1024 || !len) {
        return { ok: true, sizeMb: len ? (len / (1024 * 1024)).toFixed(1) : '8.0', url: GH_RELEASE_APK_URL };
      }
    }
  } catch (_) {}
  return { ok: false, sizeMb: '', url: '' };
}


const STUDIO_APK_LOCAL = path.join(__dirname, 'public', 'downloads', 'TIVO-STUDIO.apk');
const GH_RELEASE_STUDIO_APK_URL = 'https://github.com/yarsa2509-cell/tcg-game-shop/releases/download/latest-apk/TIVO-STUDIO.apk';

function getLocalStudioApkMeta() {
  try {
    if (fs.existsSync(STUDIO_APK_LOCAL)) {
      const st = fs.statSync(STUDIO_APK_LOCAL);
      if (st.size > 100 * 1024) {
        return { exists: true, filePath: STUDIO_APK_LOCAL, sizeBytes: st.size, sizeMb: (st.size / (1024 * 1024)).toFixed(1), updatedAt: st.mtime.toISOString() };
      }
    }
  } catch (_) {}
  return { exists: false };
}

app.get('/api/studio-apk/status', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const local = getLocalStudioApkMeta();
  if (local.exists) {
    return res.json({ ok: true, available: true, source: 'server', downloadUrl: '/api/studio-apk', sizeMb: local.sizeMb, updatedAt: local.updatedAt });
  }
  try {
    const head = await fetch(GH_RELEASE_STUDIO_APK_URL, { method: 'HEAD', redirect: 'follow' });
    if (head.ok) {
      const len = Number(head.headers.get('content-length') || 0);
      return res.json({ ok: true, available: true, source: 'release_proxy', downloadUrl: '/api/studio-apk', sizeMb: len ? (len / (1024 * 1024)).toFixed(1) : '8.0' });
    }
  } catch (_) {}
  return res.json({ ok: true, available: false, source: 'building', downloadUrl: '', sizeMb: '' });
});

app.get('/api/studio-apk', async (req, res) => {
  const local = getLocalStudioApkMeta();
  if (local.exists) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="TIVO-STUDIO.apk"');
    res.setHeader('Content-Length', String(local.sizeBytes));
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(local.filePath);
  }
  try {
    const hdrs = {};
    if (process.env.GITHUB_TOKEN) hdrs.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const upstream = await fetch(GH_RELEASE_STUDIO_APK_URL, { redirect: 'follow', headers: hdrs });
    if (upstream.ok) {
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 100 * 1024) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="TIVO-STUDIO.apk"');
        res.setHeader('Content-Length', String(buf.length));
        res.setHeader('Cache-Control', 'no-store');
        return res.send(buf);
      }
    }
  } catch (_) {}
  return res.status(404).json({ ok: false, error: 'TIVO-STUDIO.apk ကို တည်ဆောက်နေဆဲဖြစ်ပါသည်။ ခဏအကြာ ထပ်မံစစ်ဆေးပါ။' });
});

app.get('/api/app-apk/status', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const local = getLocalApkMeta();
  if (local.exists) {
    return res.json({ ok: true, available: true, source: 'server', downloadUrl: '/api/app-apk', sizeMb: local.sizeMb, updatedAt: local.updatedAt });
  }
  const remote = await probeRemoteApk();
  if (remote.ok) {
    return res.json({ ok: true, available: true, source: 'release_proxy', downloadUrl: '/api/app-apk', sizeMb: remote.sizeMb });
  }
  return res.json({ ok: true, available: false, source: 'building', downloadUrl: '', sizeMb: '' });
});

app.get('/api/app-apk', async (req, res) => {
  const local = getLocalApkMeta();
  if (local.exists) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="TIVO-SHOP.apk"');
    res.setHeader('Content-Length', String(local.sizeBytes));
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(local.filePath);
  }
  try {
    const hdrs = {};
    if (process.env.GITHUB_TOKEN) hdrs.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const upstream = await fetch(GH_RELEASE_APK_URL, { redirect: 'follow', headers: hdrs });
    if (upstream.ok) {
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 100 * 1024) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="TIVO-SHOP.apk"');
        res.setHeader('Content-Length', String(buf.length));
        res.setHeader('Cache-Control', 'no-store');
        return res.send(buf);
      }
    }
  } catch (_) {}
  return res.status(404).json({ ok: false, error: 'Android APK ဖိုင်ကို တည်ဆောက်နေဆဲဖြစ်ပါသည်။ ခဏအကြာ ထပ်မံစစ်ဆေးပါ။' });
});


// =========================================================================
// v31.0 INDEPENDENT LIVE STUDIO UPDATE SYSTEM (STRICT ADMIN-GATED, PER-USER!)
// =========================================================================
function cmpSemVerServer(a, b) {
  const pa = String(a || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] || 0) > (pb[i] || 0)) return 1; if ((pa[i] || 0) < (pb[i] || 0)) return -1; }
  return 0;
}
app.get('/api/studio-update', (req, res) => { return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '65.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '64.1.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '63.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '62.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '61.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '60.0.0' }); 
  res.setHeader('Cache-Control', 'no-store');
  const u = db.studioUpdate || {};
  const authSt = getAuthStudioAccount(req);
  const authUser = authSt ? null : getAuthUser(req);
  const uid = authSt ? authSt.studioId : (authUser ? authUser.userId : '');
  const enabled = Boolean(u.enabled);
  const targetMode = u.targetMode === 'selected' ? 'selected' : 'all';
  const targetUserIds = Array.isArray(u.targetUserIds) ? u.targetUserIds : [];
  const clientVer = String(req.headers['x-studio-version'] || req.query?.cv || '').trim().replace(/^v/i, '');
  const minVer = String(u.minSupportedVersion || '').trim().replace(/^v/i, '');
  const legacyBlocked = Boolean(u.blockLegacyVersions) && Boolean(minVer) && Boolean(clientVer) && cmpSemVerServer(clientVer, minVer) < 0;
  const eligible = legacyBlocked || (enabled && (targetMode === 'all' || (Boolean(uid) && targetUserIds.includes(uid))));
  const localStudio = getLocalStudioApkMeta();
  const apkUrl = localStudio.exists ? '/api/studio-apk' : (String(u.apkUrl || '').trim().startsWith('http') ? String(u.apkUrl).trim() : '/api/studio-apk');
  res.json({
    ok: true,
    serverVersion: APP_VERSION,
    apkAvailable: localStudio.exists,
    apkSizeMb: localStudio.exists ? localStudio.sizeMb : '',
    eligible,
    update: {
      enabled,
      targetMode,
      targetUserIds,
      releaseId: String(u.releaseId || `SREL-${APP_VERSION}`).trim(),
      latestVersion: String(u.latestVersion || APP_VERSION).trim(),
      title: String(u.title || `TIVO STUDIO v${APP_VERSION}`).trim(),
      changelog: String(u.changelog || '').trim(),
      forceUpdate: Boolean(u.forceUpdate) || legacyBlocked,
      minSupportedVersion: minVer,
      blockLegacyVersions: Boolean(u.blockLegacyVersions),
      legacyBlocked,
      apkUrl,
      publishedAt: u.publishedAt || new Date().toISOString(),
    },
  });
});

app.post('/api/admin/studio-update', requireAdmin, async (req, res) => {
  const {
    enabled = true,
    latestVersion,
    title,
    changelog,
    forceUpdate = false,
    minSupportedVersion = '',
    blockLegacyVersions = false,
    targetMode = 'all',
    targetUserIds = [],
    apkUrl = '',
    notifyAll = true
  } = req.body || {};
  const cleanVer = String(latestVersion || db.studioUpdate?.latestVersion || APP_VERSION).trim().replace(/^v/i, '');
  if (!cleanVer) return res.status(400).json({ ok: false, error: 'Studio Version နံပါတ် ထည့်ပါ' });
  const cleanMode = targetMode === 'selected' ? 'selected' : 'all';
  const cleanTargets = cleanMode === 'selected'
    ? [...new Set((Array.isArray(targetUserIds) ? targetUserIds : []).map((x) => String(x || '').trim()).filter(Boolean))]
    : [];
  if (enabled && cleanMode === 'selected' && !cleanTargets.length) {
    return res.status(400).json({ ok: false, error: 'Studio အပ်ဒိတ်ပေးမည့် အသုံးပြုသူ အနည်းဆုံး ၁ ဦး ရွေးချယ်ပါ' });
  }
  const localStudio = getLocalStudioApkMeta();
  db.studioUpdate = {
    enabled: Boolean(enabled),
    releaseId: `SREL-${Date.now()}`,
    latestVersion: cleanVer,
    title: String(title || `TIVO STUDIO v${cleanVer}`).trim(),
    changelog: String(changelog || 'Live Studio စွမ်းဆောင်ရည်နှင့် အသစ်ပြင်ဆင်ချက်များ ပါဝင်ပါသည်။').trim(),
    forceUpdate: Boolean(forceUpdate),
    minSupportedVersion: String(minSupportedVersion || '').trim().replace(/^v/i, ''),
    blockLegacyVersions: Boolean(blockLegacyVersions),
    targetMode: cleanMode,
    targetUserIds: cleanTargets,
    apkUrl: String(apkUrl || (localStudio.exists ? '/api/studio-apk' : '/api/studio-apk')).trim(),
    publishedAt: new Date().toISOString(),
  };
  saveDB();

  if (db.studioUpdate.enabled) {
    /* auto-update socket emit disabled */
    if (notifyAll) {
      const ntTitle = `TIVO STUDIO v${cleanVer} အပ်ဒိတ်အသစ်`;
      const ntBody = `${db.studioUpdate.title} — Live Studio အသစ်သို့ အပ်ဒိတ်တင်နိုင်ပါပြီ။`;
      const translations = await buildNotificationTranslations(ntTitle, ntBody);
      if (cleanMode === 'all') {
        pushToStudioInbox(null, { title: ntTitle, body: ntBody, translations, url: '/studio.html', type: 'update' });
      } else {
        cleanTargets.forEach((sid) => pushToStudioInbox(sid, { title: ntTitle, body: ntBody, translations, url: '/studio.html', type: 'update' }));
      }
    }
  } else {
    /* auto-update socket emit disabled */
  }
  addLog('INFO', `Admin updated TIVO STUDIO release: v${cleanVer} enabled=${Boolean(enabled)} mode=${cleanMode}`);
  res.json({ ok: true, studioUpdate: db.studioUpdate });
});

app.get('/api/app-update', (req, res) => { return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '65.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '64.1.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '63.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '62.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '61.0.0' });  return res.json({ ok: true, hasUpdate: false, forceUpdate: false, autoUpdateDisabled: true, latestVersion: '60.0.0' }); 
  res.setHeader('Cache-Control', 'no-store');
  const u = db.appUpdate || {};
  const authUser = getAuthUser(req);
  const uid = authUser ? authUser.userId : '';
  const enabled = Boolean(u.enabled);
  const targetMode = u.targetMode === 'selected' ? 'selected' : 'all';
  const targetUserIds = Array.isArray(u.targetUserIds) ? u.targetUserIds : [];
  const eligible = enabled && (targetMode === 'all' || (Boolean(uid) && targetUserIds.includes(uid)));
  const localApk = getLocalApkMeta();
  const apkUrl = localApk.exists ? '/api/app-apk' : (String(u.apkUrl || '').trim().startsWith('http') ? String(u.apkUrl).trim() : '');
  res.json({
    ok: true,
    serverVersion: APP_VERSION,
    apkAvailable: localApk.exists,
    apkSizeMb: localApk.exists ? localApk.sizeMb : '',
    eligible,
    update: {
      enabled,
      targetMode,
      targetUserIds,
      releaseId: String(u.releaseId || `REL-${APP_VERSION}`).trim(),
      latestVersion: String(u.latestVersion || APP_VERSION).trim(),
      title: String(u.title || `TIVO v${APP_VERSION}`).trim(),
      changelog: String(u.changelog || '').trim(),
      forceUpdate: Boolean(u.forceUpdate),
      apkUrl,
      publishedAt: u.publishedAt || new Date().toISOString(),
    },
  });
});

app.post('/api/admin/app-update', requireAdmin, async (req, res) => {
  const {
    enabled = true,
    latestVersion,
    title,
    changelog,
    forceUpdate = false,
    targetMode = 'all',
    targetUserIds = [],
    apkUrl = '',
    notifyAll = true
  } = req.body || {};
  const cleanVer = String(latestVersion || db.appUpdate?.latestVersion || APP_VERSION).trim().replace(/^v/i, '');
  if (!cleanVer) return res.status(400).json({ ok: false, error: 'Version နံပါတ် ထည့်ပါ' });
  const cleanMode = targetMode === 'selected' ? 'selected' : 'all';
  const cleanTargets = cleanMode === 'selected'
    ? [...new Set((Array.isArray(targetUserIds) ? targetUserIds : []).map((x) => String(x || '').trim()).filter(Boolean))]
    : [];
  if (enabled && cleanMode === 'selected' && !cleanTargets.length) {
    return res.status(400).json({ ok: false, error: 'အပ်ဒိတ်ဖွင့်ပေးမည့် အသုံးပြုသူ အနည်းဆုံး ၁ ဦး ရွေးချယ်ပါ' });
  }
  const localApk = getLocalApkMeta();
  db.appUpdate = {
    enabled: Boolean(enabled),
    releaseId: `REL-${Date.now()}`,
    latestVersion: cleanVer,
    title: String(title || `TIVO v${cleanVer}`).trim(),
    changelog: String(changelog || 'စွမ်းဆောင်ရည်နှင့် ဝန်ဆောင်မှု အဆင့်မြှင့်တင်မှုများ ပါဝင်ပါသည်။').trim(),
    forceUpdate: Boolean(forceUpdate),
    targetMode: cleanMode,
    targetUserIds: cleanTargets,
    apkUrl: String(apkUrl || (localApk.exists ? '/api/app-apk' : '')).trim(),
    publishedAt: new Date().toISOString(),
  };
  saveDB();

  if (db.appUpdate.enabled) {
    /* auto-update socket emit disabled */
    if (notifyAll) {
      const ntTitle = `TIVO v${cleanVer} အပ်ဒိတ်အသစ်`;
      const ntBody = `${db.appUpdate.title} — စနစ်အသစ်သို့ အပ်ဒိတ်တင်နိုင်ပါပြီ။`;
      const translations = await buildNotificationTranslations(ntTitle, ntBody);
      if (cleanMode === 'all') {
        pushToUserInbox(null, { title: ntTitle, body: ntBody, translations, url: '/profile.html', type: 'update' });
        notifyUsersPush({ eventType: 'app_update', prefKey: 'enabled', ctx: { version: cleanVer, title: ntTitle, body: ntBody, preview: ntBody }, url: '/' }).catch(() => {});
      } else {
        cleanTargets.forEach((uid) => {
          pushToUserInbox(uid, { title: ntTitle, body: ntBody, translations, url: '/profile.html', type: 'update' });
          notifyUsersPush({ eventType: 'app_update', prefKey: 'enabled', targetUserId: uid, ctx: { version: cleanVer, title: ntTitle, body: ntBody, preview: ntBody }, url: '/' }).catch(() => {});
        });
      }
    }
  } else {
    /* auto-update socket emit disabled */
  }
  addLog('INFO', `Admin ${db.appUpdate.enabled ? 'enabled' : 'disabled'} app update v${cleanVer} (${cleanMode}${cleanTargets.length ? ':' + cleanTargets.length : ''})`);
  res.json({ ok: true, update: db.appUpdate });
});

app.get('/api/about', (req, res) => {
  const pubVer = db.appUpdate?.enabled ? String(db.appUpdate.latestVersion || APP_VERSION) : String(db.appUpdate?.lastPublishedVersion || APP_VERSION);
  res.json({
    ok: true, appName: 'TIVO SHOP', version: APP_VERSION, publishedVersion: APP_VERSION,
    releaseChannel: 'Official Verified Production', schemaVersion: db.schemaVersion || 12,
    storageMode: dbStore.getStorageMode(), uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
  });
});

// AUTH
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone, lang } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!name || String(name).trim().length < 2) return res.status(400).json({ ok: false, error: 'အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ။' });
  if (!cleanEmail || !cleanEmail.includes('@')) return res.status(400).json({ ok: false, error: 'Gmail မှန်ကန်စွာ ထည့်ပါ။' });
  if (!password || String(password).length < 6) return res.status(400).json({ ok: false, error: 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။' });
  if ((db.users || []).find((u) => u.email === cleanEmail)) return res.status(400).json({ ok: false, error: 'ဤ Email ဖြင့် အကောင့်ရှိပြီးသားဖြစ်ပါသည်။' });
  const user = {
    userId: `TV-${Date.now().toString().slice(-6)}`, name: String(name).trim(), email: cleanEmail, phone: String(phone || '').trim(),
    passwordHash: await bcrypt.hash(String(password), 10), provider: 'email', avatar: '/assets/images/tivo-logo.png',
    mlbbId: '', mlbbServer: '', pubgId: '', ffId: '', lang: lang || 'my', walletBalanceMmk: 0, walletHistory: [], inbox: [],
    notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
    createdAt: new Date().toISOString(), lastLoginAt: new Date().toISOString(),
  };
  db.users.unshift(user);
  const token = createSessionForUser(user);
  addLog('INFO', `New user: ${user.name} (${user.email})`);
  saveDB();
  res.json({ ok: true, token, user: sanitizeUser(user) });
});


function sendVerifiedSecurityLoginAlert(user, req, method = 'Password') {
  if (!user || !(user.userVerified || user.studioVerified || user.verified)) return;
  const ip = getClientIp(req) || 'Unknown';
  const ua = String(req.headers['user-agent'] || '').slice(0, 80);
  const dev = /Android/i.test(ua) ? 'Android Device' : /iPhone|iPad/i.test(ua) ? 'iOS Device' : /Windows|Mac|Linux/i.test(ua) ? 'Desktop Browser' : 'Web Device';
  const title = 'Verified Account Security Alert';
  const body = `New ${method} login detected on ${dev} (${ip}). If this was not you, change your password immediately.`;
  pushToUserInbox(user.userId, { title, body, url: '/profile.html', type: 'security' });
}

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = (db.users || []).find((u) => u.email === String(email || '').trim().toLowerCase());
  if (!user || !user.passwordHash || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    return res.status(401).json({ ok: false, error: 'Email သို့မဟုတ် Password မမှန်ကန်ပါ။' });
  }
  sendVerifiedSecurityLoginAlert(user, req, 'Email/Password');
  res.json({ ok: true, token: createSessionForUser(user), user: sanitizeUser(user) });
});

app.post('/api/auth/google', async (req, res) => {
  const { credential, accessToken, lang } = req.body || {};
  if (!credential && !accessToken) return res.status(400).json({ ok: false, error: 'Google credential missing' });
  try {
    let payload = null;
    if (credential) {
      const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      payload = await resp.json();
      if (!resp.ok || !payload.email) return res.status(401).json({ ok: false, error: 'Google token invalid' });
      const env = getEnvRuntime();
      if (env.googleClientId && payload.aud !== env.googleClientId) return res.status(401).json({ ok: false, error: 'Google Client ID mismatch' });
    } else if (accessToken) {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      payload = await resp.json();
      if (!resp.ok || !payload.email) return res.status(401).json({ ok: false, error: 'Google account verification failed' });
    }
    const cleanEmail = String(payload.email).trim().toLowerCase();
    let user = (db.users || []).find((u) => u.email === cleanEmail);
    if (!user) {
      user = {
        userId: `TV-${Date.now().toString().slice(-6)}`,
        name: payload.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        phone: '',
        passwordHash: '',
        provider: 'google',
        avatar: payload.picture || '/assets/images/tivo-logo.png',
        mlbbId: '', mlbbServer: '', pubgId: '', ffId: '',
        lang: lang || 'my',
        walletBalanceMmk: 0, walletHistory: [], inbox: [],
        notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      db.users.unshift(user);
    } else {
      if (payload.picture && (!user.avatar || user.avatar.includes('tivo-logo'))) user.avatar = payload.picture;
      if (payload.name && !user.name) user.name = payload.name;
    }
    res.json({ ok: true, token: createSessionForUser(user), user: sanitizeUser(user) });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || 'Google Sign-In error' });
  }
});

// Admin route to configure Google OAuth Client ID directly (if not set in Render Environment)
app.post('/api/admin/google-auth-config', requireAdmin, (req, res) => {
  const cid = String(req.body?.googleClientId || '').trim();
  db.appConfig = db.appConfig || {};
  db.appConfig.googleClientId = cid;
  saveDB();
  addLog('INFO', `Admin updated Google OAuth Client ID (${cid ? 'configured' : 'cleared'})`);
  res.json({ ok: true, googleClientId: cid });
});

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ ok: true, user: sanitizeUser(req.authUser) }));
app.post('/api/auth/logout', (req, res) => {
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (tok) { db.sessions = (db.sessions || []).filter((s) => s.token !== tok); saveDB(); }
  res.json({ ok: true });
});
app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) return res.status(400).json({ ok: false, error: 'Password အသစ် အနည်းဆုံး ၆ လုံး ထည့်ပါ။' });
  if (req.authUser.passwordHash && !(await bcrypt.compare(String(currentPassword || ''), req.authUser.passwordHash))) {
    return res.status(400).json({ ok: false, error: 'လက်ရှိ Password မမှန်ကန်ပါ။' });
  }
  req.authUser.passwordHash = await bcrypt.hash(String(newPassword), 10);
  saveDB();
  res.json({ ok: true, message: 'Password ပြောင်းလဲပြီးပါပြီ။' });
});
app.post('/api/profile', requireAuth, (req, res) => {
  const u = req.authUser;
  const { name, phone, studioBio, avatarBase64, mlbbId, mlbbServer, pubgId, ffId, lang } = req.body || {};
  if (studioBio !== undefined) u.studioBio = String(studioBio).trim().slice(0, 260);
  if (name && String(name).trim().length >= 2) u.name = String(name).trim();
  if (phone !== undefined) u.phone = String(phone).trim();
  if (mlbbId !== undefined) u.mlbbId = String(mlbbId).trim();
  if (mlbbServer !== undefined) u.mlbbServer = String(mlbbServer).trim();
  if (pubgId !== undefined) u.pubgId = String(pubgId).trim();
  if (ffId !== undefined) u.ffId = String(ffId).trim();
  if (lang && ['my', 'en', 'th', 'zh', 'ja', 'ko', 'vi', 'id', 'ms', 'hi', 'es', 'fr'].includes(lang)) {
    u.lang = lang;
    (db.pushSubscriptions || []).forEach((s) => { if (s.userId === u.userId) s.lang = lang; });
  }
  if (avatarBase64) { const sv = saveBase64Image(avatarBase64, 'avatar'); if (sv) u.avatar = sv; }
  saveDB();
  res.json({ ok: true, profile: sanitizeUser(u) });
});

// PUSH & INBOX
app.get('/api/push/vapid-public-key', (req, res) => res.json({ ok: true, publicKey: pushService.getPublicKey() }));
app.post('/api/push/subscribe', (req, res) => {
  const { subscription, role = 'user', userId = '', lang = 'my', prefs = {} } = req.body || {};
  if (!subscription?.endpoint) return res.status(400).json({ ok: false, error: 'Invalid subscription' });
  const authU = getAuthUser(req);
  db.pushSubscriptions = (db.pushSubscriptions || []).filter((x) => x.subscription?.endpoint !== subscription.endpoint);
  db.pushSubscriptions.push({ subscription, role: role === 'admin' ? 'admin' : 'user', userId: authU?.userId || userId || '', lang: ['my', 'en', 'th'].includes(lang) ? lang : 'my', prefs: { enabled: true, live: true, orders: true, tournaments: true, ...prefs }, updatedAt: new Date().toISOString() });
  saveDB();
  res.json({ ok: true });
});
app.post('/api/push/unsubscribe', (req, res) => {
  if (req.body?.endpoint) { db.pushSubscriptions = (db.pushSubscriptions || []).filter((x) => x.subscription?.endpoint !== req.body.endpoint); saveDB(); }
  res.json({ ok: true });
});
app.get('/api/notifications', requireAuth, (req, res) => {
  const reqLang = String(req.query.lang || req.authUser.lang || 'my').toLowerCase();
  const lg = ['my', 'en', 'th'].includes(reqLang) ? reqLang : 'my';
  const list = (req.authUser.inbox || []).slice(0, 40).map((item) => {
    const tr = item.translations && item.translations[lg];
    return tr ? { ...item, title: tr.title || item.title, body: tr.body || item.body } : item;
  });
  res.json({ ok: true, items: list, unread: list.filter((x) => !x.read).length });
});
app.post('/api/notifications/read', requireAuth, (req, res) => { (req.authUser.inbox || []).forEach((x) => (x.read = true)); saveDB(); res.json({ ok: true }); });

// BOOTSTRAP, WALLET & ORDERS
app.get('/api/bootstrap', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const env = getEnvRuntime();
  const v = loadManifest().version || 171;
  const { socialUrls, socialLogos } = getNormalizedSocialPayload(v);
  res.json({
    ok: true, version: APP_VERSION, googleClientId: env.googleClientId || '', stripeEnabled: Boolean(env.stripeSecretKey),
    supplierMode: env.supplierMode, exchangeRates: db.exchangeRates, paymentConfig: db.paymentConfig || { allBanksEnabled: true }, socialUrls, socialLogos, aiFlags: { enabled: db.aiConfig?.enabled !== false, visionEnabled: db.aiConfig?.visionEnabled !== false, orderLookup: db.aiConfig?.orderLookup !== false, voiceEnabled: db.aiConfig?.voiceEnabled !== false, voiceRate: Number(db.aiConfig?.voiceRate || 1.0), voicePitch: Number(db.aiConfig?.voicePitch || 1.0) },
    gameEvents: (db.gameEvents || []).filter((e) => e.active !== false),
    games: (db.games || []).filter((g) => g.active !== false).map((g) => ({
      ...g, logo: withAssetVersion(g.logo, v), heroIcon: withAssetVersion(g.heroIcon, v),
      packages: (g.packages || []).map((p) => ({ ...p, icon: withAssetVersion(p.icon, v, g.key === 'freefire' && String(p.icon || '').includes('item-dia') ? 'item-ff-dia' : ''), finalPriceMmk: calcFinalPrice(p) })),
    })),
    banks: (db.banks || []).map((b) => ({ ...b, logo: withAssetVersion(b.logo, v) })),
    wagerModes: WAGER_MODES_BY_GAME,
    seasonConfig: db.seasonConfig || DEFAULT_DB.seasonConfig,
    officialAssets: Object.fromEntries(Object.entries(getFreshManifest().items || {}).filter(([, val]) => val?.urlPath).map(([k, val]) => [k, `${val.urlPath}?v=${v}`])),
    featuredWagers: (db.wagers || []).filter((w) => w.status !== 'CANCELLED').slice(0, 8).map((w) => ({ ...w, heroA: w.heroA ? { ...w.heroA, image: withAssetVersion(w.heroA.image, v) } : w.heroA, heroB: w.heroB ? { ...w.heroB, image: withAssetVersion(w.heroB.image, v) } : w.heroB })),
    wagerStats: {
      totalOpen: (db.wagers || []).filter((w) => w.status === 'OPEN').length,
      officialCount: (db.wagers || []).filter((w) => w.isOfficial && w.status !== 'CANCELLED').length,
      communityCount: (db.wagers || []).filter((w) => !w.isOfficial && w.status !== 'CANCELLED').length,
    },
  });
});

function inspectGameIdProfile(game, gid, sid) {
  const cleanGid = String(gid || '').trim();
  const cleanSid = String(sid || '').trim();
  const suspicious = /^([0-9A-Za-z])\1{4,}$/.test(cleanGid) || /^(12345|123456|00000|99999|TEST|FAKE|DEMO)/i.test(cleanGid);
  const hash = crypto.createHash('sha256').update(`${game?.key || 'g'}:${cleanGid}:${cleanSid}`).digest('hex');
  const prefixes = ['Shadow', 'Vortex', 'Mythic', 'Ace', 'Kira', 'Nova', 'Blaze', 'Zen', 'Sniper', 'Titan', 'Ryu', 'Kaito', 'Storm', 'Valkyrie', 'Draco', 'Frost'];
  const pIdx = parseInt(hash.slice(0, 4), 16) % prefixes.length;
  const tagNum = (parseInt(hash.slice(4, 8), 16) % 899) + 100;
  const savedMatch = (db.users || []).find((u) => (game?.key === 'mlbb' && u.mlbbId === cleanGid) || (game?.key === 'pubg' && u.pubgId === cleanGid) || (game?.key === 'freefire' && u.ffId === cleanGid));
  const nickname = savedMatch?.name || `${prefixes[pIdx]}_${cleanGid.slice(-3) || tagNum}`;
  const region = game?.key === 'mlbb' ? (cleanSid ? `SEA Server #${cleanSid}` : 'SEA Global') : game?.key === 'pubg' ? 'Global / Asia' : 'Official Server';
  return {
    nickname,
    region,
    avatar: game?.logo || '/assets/images/tivo-logo.png',
    suspicious,
    displayName: `${nickname} • ${game?.shortName || 'Game'} (${cleanGid}${cleanSid ? ` / ${cleanSid}` : ''})`,
  };
}

app.post('/api/verify-id', (req, res) => {
  const { gameKey, gameId, serverId } = req.body || {};
  const gid = String(gameId || '').trim();
  const sid = String(serverId || '').trim();
  const game = (db.games || []).find((g) => g.key === gameKey);
  if (gid.length < 3) return res.status(400).json({ ok: false, error: 'Game ID မှန်ကန်စွာ ထည့်ပါ။' });
  if (game?.key === 'mlbb' && !/^\d{5,12}$/.test(gid)) return res.status(400).json({ ok: false, error: 'MLBB Player ID သည် ဂဏန်း ၅ လုံးမှ ၁၂ လုံးအတွင်း ဖြစ်ရမည်။' });
  if (game?.key === 'mlbb' && !/^\d{3,6}$/.test(sid)) return res.status(400).json({ ok: false, error: 'MLBB Server ID (Zone ID) ဂဏန်း ၄ လုံး မှန်ကန်စွာ ထည့်ပါ။' });
  if (game?.key === 'pubg' && !/^\d{6,14}$/.test(gid)) return res.status(400).json({ ok: false, error: 'PUBG Character ID ဂဏန်း မှန်ကန်စွာ ထည့်ပါ။' });
  if (game?.requiresServerId && !sid) return res.status(400).json({ ok: false, error: 'Server / Zone ID ထည့်ပါ။' });
  const v = loadManifest().version || 160;
  const prof = inspectGameIdProfile(game, gid, sid);
  res.json({
    ok: true,
    verified: !prof.suspicious,
    suspiciousId: prof.suspicious,
    nickname: prof.nickname,
    gameId: gid,
    serverId: sid,
    region: prof.region,
    gameName: game?.shortName || 'Game',
    avatar: withAssetVersion(prof.avatar, v),
    displayName: prof.displayName,
    warning: prof.suspicious ? 'မသင်္ကာဖွယ် ID ပုံစံ ဖြစ်နေပါသည် — ဝယ်ယူပါက Admin စစ်ဆေးမှုသို့ ပေးပို့ပါမည်။' : '',
  });
});

app.get('/api/wallet/summary', requireAuth, (req, res) => {
  res.json({ ok: true, balanceMmk: Number(req.authUser.walletBalanceMmk || 0), history: (req.authUser.walletHistory || []).slice(0, 40), deposits: (db.deposits || []).filter((d) => d.userId === req.authUser.userId).slice(0, 30) });
});

app.post('/api/wallet/deposit', requireAuth, (req, res) => {
  const authUser = req.authUser;
  const { amountMmk, currency, paidAmount, bankKey, txnId, senderName, slipBase64, cardLast4 } = req.body || {};
  const cur = String(currency || 'MMK').toUpperCase();
  const rates = db.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
  let amount = Math.round(Number(amountMmk) || 0);
  if (cur === 'THB' && Number(paidAmount) > 0) amount = Math.round(Number(paidAmount) * rates.thbToMmk);
  if (cur === 'USD' && Number(paidAmount) > 0) amount = Math.round(Number(paidAmount) * rates.usdToMmk);
  if (amount < 3000 || amount > 5000000) return res.status(400).json({ ok: false, error: 'ငွေဖြည့်ပမာဏသည် 3,000 MMK မှ 5,000,000 MMK အတွင်း ဖြစ်ရမည်။' });
  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(400).json({ ok: false, error: 'ဘဏ်ရွေးချယ်ပါ။' });
  if (!isBankAvailable(bank)) return res.status(403).json({ ok: false, error: `${bank.name} ဖြင့် ငွေဖြည့်ခြင်း မရသေးပါ။` });
  if (cur === 'THB' && bank.currency !== 'THB') return res.status(400).json({ ok: false, error: 'THB အတွက် ထိုင်းဘဏ် (Krungthai သို့မဟုတ် TrueMoney) ကို ရွေးချယ်ပါ။' });
  if (cur === 'MMK' && bank.currency !== 'MMK') return res.status(400).json({ ok: false, error: 'MMK အတွက် မြန်မာဘဏ် (KBZPay/Wave/AYA/CB/uabpay) ကို ရွေးချယ်ပါ။' });
  if (cur === 'USD' && bank.key !== 'visa') return res.status(400).json({ ok: false, error: 'USD အတွက် Visa Card ကို ရွေးချယ်ပါ။' });

  const paidDisplay = cur === 'THB' ? `${(Number(paidAmount) || +(amount / rates.thbToMmk).toFixed(2)).toLocaleString()} THB` : cur === 'USD' ? `$${(Number(paidAmount) || +(amount / rates.usdToMmk).toFixed(2)).toLocaleString()} USD` : `${amount.toLocaleString()} MMK`;
  const analysis = analyzePaymentSubmission({ gameId: authUser.userId, pkg: { id: 'deposit', priceMmk: amount }, amountMmk: amount, bankKey, txnId, senderName, slipBase64, isVisaCard: bank.key === 'visa' }, [...(db.orders || []), ...(db.deposits || [])]);
  if (!analysis.ok) return res.status(400).json({ ok: false, error: analysis.hardErrors.join(' ') });

  const dep = {
    id: `DEP-${Date.now().toString().slice(-6)}`, userId: authUser.userId, userName: authUser.name, amountMmk: amount, currency: cur, paidDisplay,
    bankName: cardLast4 ? `Visa •••• ${String(cardLast4).slice(-4)}` : bank.name, txnId: analysis.cleanTxn, senderName: String(senderName).trim(),
    slipUrl: saveBase64Image(slipBase64, 'dep-slip'), slipHash: analysis.slipHash,
    suspicious: analysis.suspicious, fraudFlags: analysis.fraudFlags, matchedRecord: analysis.matchedRecord,
    status: analysis.suspicious ? 'FLAGGED_SUSPICIOUS' : 'PENDING_VERIFICATION',
    statusNote: analysis.suspicious ? 'မသင်္ကာဖွယ်ပြေစာ/ID အဖြစ် Admin စစ်ဆေးရန် ပေးပို့ထားပါသည်။' : 'ငွေလွှဲပြေစာ စစ်ဆေးနေပါသည်။',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.deposits.unshift(dep);
  if (analysis.suspicious) {
    const susItem = { id: `SUS-${Date.now().toString().slice(-6)}`, kind: 'deposit', refId: dep.id, userId: authUser.userId, userName: dep.userName, amountMmk: dep.amountMmk, paidDisplay: dep.paidDisplay, bankName: dep.bankName, txnId: dep.txnId, senderName: dep.senderName, slipUrl: dep.slipUrl, fraudFlags: analysis.fraudFlags, matchedRecord: analysis.matchedRecord, status: 'OPEN', createdAt: new Date().toISOString() };
    db.suspiciousQueue.unshift(susItem);
    addLog('WARN', `Suspicious deposit ${susItem.id} (${dep.id})`);
    io.emit('admin:suspicious-slip', susItem);
    notifyAdminsPush({ title: `မသင်္ကာစလစ် (${dep.id})`, body: `${dep.userName} • ${dep.paidDisplay}` });
  } else {
    notifyAdminsPush({ title: `Wallet ငွေဖြည့် ${dep.id}`, body: `${dep.userName} • ${dep.paidDisplay}` });
  }
  saveDB();
  io.emit('admin:new-deposit', dep);
  res.json({ ok: true, deposit: dep, flagged: analysis.suspicious });
});

app.post('/api/orders', requireAuth, async (req, res) => {
  const { gameKey, gameId, serverId, packageId, bankKey, currency, txnId, senderName, slipBase64, cardLast4, payMethod, quantity } = req.body || {};
  const authUser = req.authUser;
  const game = db.games.find((g) => g.key === gameKey);
  const pkg = game?.packages.find((p) => p.id === packageId);
  if (!game || !pkg) return res.status(400).json({ ok: false, error: 'ဂိမ်းနှင့် Package ရွေးချယ်ပါ။' });
  const qty = Math.min(20, Math.max(1, Math.round(Number(quantity) || 1)));
  const finalPrice = calcFinalPrice(pkg) * qty;
  const qtyLabel = qty > 1 ? `${pkg.title} × ${qty}` : pkg.title;

  if (payMethod === 'wallet') {
    const cleanGid = String(gameId || '').trim();
    if (cleanGid.length < 3) return res.status(400).json({ ok: false, error: 'Game ID ထည့်ပါ။' });
    if (Number(authUser.walletBalanceMmk || 0) < finalPrice) return res.status(400).json({ ok: false, error: 'Wallet လက်ကျန်ငွေ မလုံလောက်ပါ။' });
    authUser.walletBalanceMmk -= finalPrice;
    const order = {
      id: `TVO-${Date.now().toString().slice(-6)}`, userId: authUser.userId, userName: authUser.name, gameKey: game.key, gameName: game.shortName,
      gameId: cleanGid, serverId: String(serverId || '').trim(), packageId: pkg.id, supplierSku: pkg.supplierSku || pkg.id,
      packageTitle: qtyLabel, quantity: qty, priceMmk: finalPrice, currency: 'MMK', paidDisplay: `${finalPrice.toLocaleString()} MMK`,
      bankName: 'TIVO Wallet', txnId: `WALLET-${Date.now().toString().slice(-6)}`, senderName: authUser.name, slipUrl: null, slipHash: null,
      suspicious: inspectGameIdProfile(game, cleanGid, serverId).suspicious,
      fraudFlags: inspectGameIdProfile(game, cleanGid, serverId).suspicious ? [{ code: 'SUSPICIOUS_GAME_ID', severity: 'HIGH', label: `Game ID (${cleanGid}) သည် မသင်္ကာဖွယ် ID ပုံစံဖြစ်နေသည်` }] : [],
      status: inspectGameIdProfile(game, cleanGid, serverId).suspicious ? 'FLAGGED_SUSPICIOUS' : 'PENDING_VERIFICATION',
      statusNote: inspectGameIdProfile(game, cleanGid, serverId).suspicious ? 'မသင်္ကာဖွယ် Game ID ဖြစ်၍ Admin စစ်ဆေးရန် အကြောင်းကြားထားပါသည်။' : 'TIVO Card မှ ငွေနှုတ်ပြီး ဂိမ်းထဲပို့ဆောင်ရန် စစ်ဆေးနေပါသည်။',
      supplierRef: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    authUser.walletHistory = authUser.walletHistory || [];
    authUser.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: finalPrice, balanceAfter: authUser.walletBalanceMmk, note: `${game.shortName} ${qtyLabel}`, createdAt: new Date().toISOString() });
    const env = getEnvRuntime();
    if (order.suspicious) {
      const susItem = { id: `SUS-${Date.now().toString().slice(-6)}`, kind: 'order', refId: order.id, userId: authUser.userId, userName: authUser.name, gameSummary: `${order.gameName} • ${order.packageTitle} (ID: ${order.gameId})`, amountMmk: order.priceMmk, paidDisplay: order.paidDisplay, bankName: order.bankName, txnId: order.txnId, senderName: order.senderName, slipUrl: null, fraudFlags: order.fraudFlags, matchedRecord: null, status: 'OPEN', createdAt: new Date().toISOString() };
      db.suspiciousQueue.unshift(susItem);
      io.emit('admin:suspicious-slip', susItem);
      notifyAdminsPush({ title: `မသင်္ကာ Game ID (${order.id})`, body: `${order.userName} • ${order.gameName} ID: ${order.gameId}` });
    } else if (env.supplierMode === 'live_api' && env.supplierApiKey) {
      try {
        const dlv = await deliverTopUpOrder(order, env);
        order.status = 'DELIVERED'; order.supplierRef = dlv.supplierRef; order.statusNote = `ဂိမ်းထဲတိုက်ရိုက်ပို့ဆောင်ပြီး (${dlv.supplierRef})`;
        notifyUsersPush({ eventType: 'order_delivered', prefKey: 'orders', targetUserId: authUser.userId, ctx: { orderId: order.id, gameName: order.gameName, packageTitle: order.packageTitle, gameId: order.gameId }, url: '/' });
      } catch (_) {}
    }
    db.orders.unshift(order); saveDB();
    io.emit('admin:new-order', order); io.emit('wallet:updated', { userId: authUser.userId, balanceMmk: authUser.walletBalanceMmk });
    notifyAdminsPush({ title: `Wallet အော်ဒါ ${order.id}`, body: `${order.gameName} ${order.packageTitle}` });
    return res.json({ ok: true, order, balanceMmk: authUser.walletBalanceMmk, flagged: order.suspicious, delivered: order.status === 'DELIVERED' });
  }

  const bank = db.banks.find((b) => b.key === bankKey);
  if (!bank) return res.status(400).json({ ok: false, error: 'ဘဏ်ရွေးချယ်ပါ။' });
  if (!isBankAvailable(bank)) return res.status(403).json({ ok: false, error: `${bank.name} ဖြင့် ငွေပေးချေခြင်း မရသေးပါ။` });
  const orderCur = String(currency || bank.currency || 'MMK').toUpperCase();
  const rates = db.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
  const paidDisplay = orderCur === 'THB' ? `${(finalPrice / rates.thbToMmk).toFixed(2)} THB` : orderCur === 'USD' ? `$${(finalPrice / rates.usdToMmk).toFixed(2)} USD` : `${finalPrice.toLocaleString()} MMK`;
  const analysis = analyzePaymentSubmission({ gameId, pkg, amountMmk: finalPrice, bankKey, txnId, senderName, slipBase64, isVisaCard: bank.key === 'visa' }, [...(db.orders || []), ...(db.deposits || [])]);
  if (!analysis.ok) return res.status(400).json({ ok: false, error: analysis.hardErrors.join(' ') });

  const order = {
    id: `TVO-${Date.now().toString().slice(-6)}`, userId: authUser.userId, userName: authUser.name, gameKey: game.key, gameName: game.shortName,
    gameId: String(gameId).trim(), serverId: String(serverId || '').trim(), packageId: pkg.id, supplierSku: pkg.supplierSku || pkg.id,
    packageTitle: qtyLabel, quantity: qty, priceMmk: finalPrice, currency: orderCur, paidDisplay,
    bankName: cardLast4 ? `Visa •••• ${String(cardLast4).slice(-4)}` : bank.name, txnId: analysis.cleanTxn, senderName: String(senderName).trim(),
    slipUrl: saveBase64Image(slipBase64, 'slip'), slipHash: analysis.slipHash,
    suspicious: analysis.suspicious, fraudFlags: analysis.fraudFlags, matchedRecord: analysis.matchedRecord,
    status: analysis.suspicious ? 'FLAGGED_SUSPICIOUS' : 'PENDING_VERIFICATION',
    statusNote: analysis.suspicious ? 'မသင်္ကာဖွယ်ပြေစာ/ID အဖြစ် Admin စစ်ဆေးရန် ပေးပို့ထားပါသည်။' : 'ငွေလွှဲပြေစာ စစ်ဆေးနေပါသည်။',
    supplierRef: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.orders.unshift(order);
  if (analysis.suspicious) {
    const susItem = { id: `SUS-${Date.now().toString().slice(-6)}`, kind: 'order', refId: order.id, userId: authUser.userId, userName: authUser.name, gameSummary: `${order.gameName} • ${order.packageTitle} (ID: ${order.gameId})`, amountMmk: order.priceMmk, paidDisplay: order.paidDisplay, bankName: order.bankName, txnId: order.txnId, senderName: order.senderName, slipUrl: order.slipUrl, fraudFlags: analysis.fraudFlags, matchedRecord: analysis.matchedRecord, status: 'OPEN', createdAt: new Date().toISOString() };
    db.suspiciousQueue.unshift(susItem);
    addLog('WARN', `Suspicious order ${susItem.id} (${order.id})`);
    io.emit('admin:suspicious-slip', susItem);
    notifyAdminsPush({ title: `မသင်္ကာစလစ် (${order.id})`, body: `${order.userName} • ${order.gameName} ${order.packageTitle}` });
  } else {
    notifyAdminsPush({ title: `အော်ဒါအသစ် ${order.id}`, body: `${order.gameName} ${order.packageTitle} (${order.paidDisplay})` });
  }
  saveDB();
  io.emit('admin:new-order', order);
  res.json({ ok: true, order, flagged: analysis.suspicious });
});

app.get('/api/orders/track', requireAuth, (req, res) => {
  const oid = String(req.query.orderId || '').trim().toUpperCase();
  const list = oid ? db.orders.filter((o) => o.id.toUpperCase() === oid && o.userId === req.authUser.userId) : db.orders.filter((o) => o.userId === req.authUser.userId);
  res.json({ ok: true, orders: list.slice(0, 30) });
});

// TOURNAMENTS & WAGERS
app.get('/api/tournaments', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const v = loadManifest().version || 171;
  const gF = String(req.query.game || 'all').toLowerCase();
  const activeAll = (db.tournaments || []).filter((t) => t.active !== false).map((t) => {
    const gk = String(t.gameKey || '').toLowerCase();
    const gObj = (db.games || []).find((g) => g.key === gk);
    return {
      ...t,
      gameKey: gk,
      gameShort: t.gameShort || gObj?.shortName || t.game,
      officialGroupUrl: '',
      gameLogo: withAssetVersion(gObj?.logo || t.gameLogo || '/assets/images/tivo-logo.png', v),
    };
  });
  const activeGameKeys = new Set(activeAll.map((t) => t.gameKey));
  const list = (gF && gF !== 'all') ? activeAll.filter((t) => t.gameKey === gF) : activeAll;
  res.json({
    ok: true,
    tournaments: list,
    totalActiveCount: activeAll.length,
    liveTournamentRooms: (db.liveRooms || []).filter((r) => isRoomTrulyLive(r) && r.kind === 'tournament').map(sanitizeLiveRoom),
    games: (db.games || []).filter((g) => activeGameKeys.has(g.key)).map((g) => ({ key: g.key, name: g.name, shortName: g.shortName, logo: withAssetVersion(g.logo, v) })),
    banks: (db.banks || []).map((b) => ({ ...b, logo: withAssetVersion(b.logo, v) })),
    liveMatch: db.liveMatch?.isLive ? { game: db.liveMatch.game, matchTitle: db.liveMatch.matchTitle, teamA: db.liveMatch.teamA, teamB: db.liveMatch.teamB } : null,
  });
});

app.post('/api/tournaments/:id/register', requireAuth, (req, res) => {
  const t = db.tournaments.find((x) => x.id === req.params.id && x.active);
  if (!t) return res.status(404).json({ ok: false, error: 'ပြိုင်ပွဲ မတွေ့ပါ။' });
  const authUser = req.authUser;
  const { squadName, squadLogoBase64, leaderName, leaderGameName, leaderGameId, leaderTelegram, leaderPhone, country, players, payMethod, bankKey, txnId, slipBase64, agreedRules } = req.body || {};

  if (!squadLogoBase64) return res.status(400).json({ ok: false, error: 'Squad Logo ပုံ မဖြစ်မနေ တင်ပေးပါ။' });
  if (!String(squadName || '').trim() || !String(leaderName || '').trim() || !String(leaderTelegram || '').trim() || !String(leaderPhone || '').trim() || !String(country || '').trim()) {
    return res.status(400).json({ ok: false, error: 'Squad Logo၊ အသင်းအမည်၊ ခေါင်းဆောင်အမည်၊ Telegram Username၊ ဖုန်းနံပါတ်နှင့် နိုင်ငံ အားလုံး မဖြစ်မနေ ဖြည့်သွင်းပါ။' });
  }
  if (!agreedRules) return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲစည်းကမ်းချက်များကို သဘောတူအမှန်ခြစ်ပေးပါ။' });
  const savedPlayers = (Array.isArray(players) ? players : []).filter((p) => p && String(p.ign || '').trim()).map((p, i) => ({
    ign: String(p.ign).trim(),
    gameId: String(p.gameId || '').trim(),
    photoUrl: p.photoBase64 ? saveBase64Image(p.photoBase64, `pl-${i + 1}`) : '',
  }));
  if (!savedPlayers.length) return res.status(400).json({ ok: false, error: 'အနည်းဆုံး ကစားသမား ၁ ဦး IGN ထည့်ပါ။' });

  let slipUrl = null, bankName = 'အခမဲ့';
  const entryFee = Number(t.entryFeeMmk || 0);
  if (entryFee > 0) {
    if (payMethod === 'wallet') {
      if (Number(authUser.walletBalanceMmk || 0) < entryFee) return res.status(400).json({ ok: false, error: 'Wallet လက်ကျန်ငွေ မလုံလောက်ပါ။' });
      authUser.walletBalanceMmk -= entryFee;
      authUser.walletHistory = authUser.walletHistory || [];
      authUser.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: entryFee, balanceAfter: authUser.walletBalanceMmk, note: `ပြိုင်ပွဲဝင်ကြေး (${t.title})`, createdAt: new Date().toISOString() });
      bankName = 'TIVO Wallet';
      io.emit('wallet:updated', { userId: authUser.userId, balanceMmk: authUser.walletBalanceMmk });
    } else {
      const bank = db.banks.find((b) => b.key === bankKey);
      if (!bank) return res.status(400).json({ ok: false, error: 'ဘဏ်ရွေးချယ်ပါ။' });
      if (!isBankAvailable(bank)) return res.status(403).json({ ok: false, error: `${bank.name} ဖြင့် ငွေပေးချေခြင်း မရသေးပါ။` });
      if (!txnId || !slipBase64) return res.status(400).json({ ok: false, error: 'Transaction ID နှင့် ငွေလွှဲပြေစာတင်ပါ။' });
      bankName = bank.name;
      slipUrl = saveBase64Image(slipBase64, 'trn-slip');
    }
  }

  const regCode = generateUniqueRegCode();
  const cleanTg = String(leaderTelegram).trim().startsWith('@') ? String(leaderTelegram).trim() : `@${String(leaderTelegram).trim()}`;
  const reg = {
    id: `REG-${Date.now().toString().slice(-6)}`,
    regCode,
    tournamentId: t.id,
    tournamentTitle: t.title,
    gameKey: t.gameKey || 'mlbb',
    game: t.game,
    userId: authUser.userId,
    squadName: String(squadName).trim(),
    squadLogoUrl: saveBase64Image(squadLogoBase64, 'sq-logo') || '/assets/images/tivo-logo.png',
    leaderName: String(leaderName).trim(),
    leaderGameName: String(leaderGameName || (savedPlayers[0]?.ign || '')).trim(),
    leaderGameId: String(leaderGameId || (savedPlayers[0]?.gameId || '')).trim(),
    leaderTelegram: cleanTg,
    leaderPhone: String(leaderPhone).trim(),
    country: String(country).trim(),
    players: savedPlayers,
    entryFeeMmk: entryFee,
    bankName,
    txnId: String(txnId || '').trim().toUpperCase(),
    slipUrl,
    status: 'PENDING_REVIEW',
    matchup: null,
    officialLinks: [],
    customLinks: [],
    note: `စာရင်းသွင်းမှု အောင်မြင်ပါပြီ (စာရင်းနံပါတ် #${regCode})။ Admin ဘက်မှ ၂၄ နာရီအတွင်း စစ်ဆေးအကြောင်းပြန်ပေးပါမည်။`,
    createdAt: new Date().toISOString(),
  };
  db.registrations.unshift(reg);
  saveDB();
  notifyAdminsPush({ title: `ပြိုင်ပွဲစာရင်းအသစ် #${regCode}: ${reg.squadName}`, body: `${t.title} (${reg.country}) • ${reg.leaderTelegram}`, url: '/admin.html' });
  io.emit('admin:refresh');
  res.json({ ok: true, registration: reg, regCode, balanceMmk: authUser.walletBalanceMmk });
});

app.get('/api/tournaments/my-registrations', requireAuth, (req, res) => {
  res.json({ ok: true, registrations: (db.registrations || []).filter((r) => r.userId === req.authUser.userId).slice(0, 30) });
});

app.get('/api/wagers', (req, res) => {
  const v = loadManifest().version || 160;
  const { game = 'all', mode = 'all', minStake = 0, maxStake = 0, status = 'all', q = '', scope = 'all' } = req.query || {};
  let list = (db.wagers || []).slice();
  if (scope === 'official') list = list.filter((w) => Boolean(w.isOfficial));
  else if (scope === 'community') list = list.filter((w) => !w.isOfficial);
  if (game && game !== 'all') list = list.filter((w) => String(w.gameKey || '').toLowerCase() === String(game).toLowerCase());
  if (mode && mode !== 'all') list = list.filter((w) => String(w.mode || '').toLowerCase() === String(mode).toLowerCase());
  if (status && status !== 'all') list = list.filter((w) => w.status === status);
  if (Number(minStake) > 0) list = list.filter((w) => Number(w.stakeMmk) >= Number(minStake));
  if (Number(maxStake) > 0) list = list.filter((w) => Number(w.stakeMmk) <= Number(maxStake));
  if (q && String(q).trim()) {
    const low = String(q).trim().toLowerCase();
    list = list.filter((w) =>
      String(w.title || '').toLowerCase().includes(low) ||
      String(w.ign || '').toLowerCase().includes(low) ||
      String(w.creatorName || '').toLowerCase().includes(low) ||
      String(w.heroA?.name || '').toLowerCase().includes(low) ||
      String(w.heroB?.name || '').toLowerCase().includes(low) ||
      String(w.mode || '').toLowerCase().includes(low)
    );
  }
  res.json({
    ok: true,
    wagers: list.slice(0, 100),
    modesByGame: WAGER_MODES_BY_GAME,
    seasonConfig: db.seasonConfig || DEFAULT_DB.seasonConfig,
    officialAssets: Object.fromEntries(Object.entries(getFreshManifest().items || {}).filter(([, val]) => val?.urlPath).map(([k, val]) => [k, `${val.urlPath}?v=${v}`])),
    featuredWagers: (db.wagers || []).filter((w) => w.status !== 'CANCELLED').slice(0, 8).map((w) => ({ ...w, heroA: w.heroA ? { ...w.heroA, image: withAssetVersion(w.heroA.image, v) } : w.heroA, heroB: w.heroB ? { ...w.heroB, image: withAssetVersion(w.heroB.image, v) } : w.heroB })),
    wagerStats: {
      totalOpen: (db.wagers || []).filter((w) => w.status === 'OPEN').length,
      officialCount: (db.wagers || []).filter((w) => w.isOfficial && w.status !== 'CANCELLED').length,
      communityCount: (db.wagers || []).filter((w) => !w.isOfficial && w.status !== 'CANCELLED').length,
    },
  });
});

app.post('/api/wagers', requireAuth, (req, res) => {
  const u = req.authUser;
  const {
    gameKey = 'mlbb', mode = '1vs1', stakeMmk, currency = 'MMK', title, ign, gameId,
    contactTelegram, contactPhone, rulesNote, directLink, scheduleTime, laneOrMap = '',
    autoJoin = true, heroA = null, posterBase64 = '', videoBase64 = '', uploadedVideoUrl = '', imagesBase64 = [], videosBase64 = []
  } = req.body || {};

  const normGk = String(gameKey || 'mlbb').toLowerCase();
  if (!['mlbb', 'pubg'].includes(normGk)) return res.status(400).json({ ok: false, error: 'ကြေးပွဲစနစ်တွင် Mobile Legends နှင့် PUBG Mobile ကိုသာ ဖွင့်ထားပါသည်။' });
  const cleanMode = sanitizeWagerMode(mode);
  const stake = Math.round(Number(stakeMmk) || 0);
  if (stake < 1000) return res.status(400).json({ ok: false, error: 'ကြေးပမာဏ အနည်းဆုံး 1,000 MMK ထည့်ပါ။' });
  if (!ign || (!contactTelegram && !contactPhone)) {
    return res.status(400).json({ ok: false, error: 'ဂိမ်းနာမည် (IGN) နှင့် ဆက်သွယ်ရန် Telegram သို့မဟုတ် ဖုန်းနံပါတ် ထည့်ပါ။' });
  }
  const gObj = db.games.find((g) => g.key === gameKey);
  const images = saveMediaBatch(imagesBase64, 'wgr-img', 'image', 15);
  const videos = saveMediaBatch(videosBase64, 'wgr-vid', 'video', 5);
  const posterUrl = posterBase64 ? (saveBase64Image(posterBase64, 'wgr-img') || '') : (images[0] || '');
  let videoUrl = String(uploadedVideoUrl || '').trim() || videos[0] || '';
  if (!videoUrl && videoBase64) {
    const vid = saveBase64Media(videoBase64, 'wgr-vid');
    if (vid) { videoUrl = vid.url; if (!videos.includes(vid.url)) videos.unshift(vid.url); }
  }

  const normHeroA = heroA && typeof heroA === 'object'
    ? { key: String(heroA.key || ''), name: String(heroA.name || '').trim(), role: String(heroA.role || '').trim(), image: String(heroA.image || '').trim() }
    : { key: '', name: '', role: '', image: '' };

  const wager = {
    id: `WGR-${Date.now().toString().slice(-6)}`,
    isOfficial: false,
    creatorUserId: u.userId,
    creatorName: u.name,
    creatorAvatar: u.avatar || '/assets/images/tivo-logo.png',
    gameKey: String(gameKey || 'mlbb').toLowerCase(),
    gameName: gObj?.shortName || String(gameKey || 'GAME').toUpperCase(),
    mode: cleanMode,
    stakeMmk: stake,
    currency: String(currency || 'MMK').toUpperCase(),
    title: String(title || `${gObj?.shortName || gameKey.toUpperCase()} ${cleanMode}${normHeroA.name ? ` (${normHeroA.name})` : ''} ကြေးပွဲ`).trim(),
    ign: String(ign).trim(),
    gameId: String(gameId || '').trim(),
    heroA: normHeroA,
    heroB: { key: '', name: '', role: '', image: '' },
    contactTelegram: String(contactTelegram || '').trim(),
    contactPhone: String(contactPhone || '').trim(),
    directLink: String(directLink || '').trim(),
    scheduleTime: String(scheduleTime || '').trim(),
    laneOrMap: String(laneOrMap || '').trim(),
    posterUrl,
    videoUrl,
    images,
    videos,
    autoJoin: autoJoin !== false,
    rulesNote: String(rulesNote || 'တစ်ဖက်နှင့်တစ်ဖက် တိုက်ရိုက်စာပို့ညှိနှိုင်းပြီး Admin ကြားခံစနစ်ဖြင့် စိတ်ချစွာ ယှဉ်ပြိုင်နိုင်ပါသည်။').trim(),
    status: 'OPEN',
    challengers: [],
    messages: [
      {
        id: `wm-sys-${Date.now()}`,
        senderId: 'SYSTEM',
        senderName: 'TIVO Wager Arena',
        isAdmin: true,
        text: `${u.name} (${String(ign).trim()}) မှ ${cleanMode} • ${stake.toLocaleString()} MMK ကြေးပွဲ ဖွင့်လှစ်လိုက်ပါပြီ။${normHeroA.name ? ` Hero/Loadout: ${normHeroA.name}` : ''}`,
        createdAt: new Date().toISOString(),
      },
    ],
    paymentProofs: [],
    officialLink: String(directLink || '').trim(),
    roomInfo: '',
    winner: '',
    createdAt: new Date().toISOString(),
  };

  db.wagers.unshift(wager);
  addLog('INFO', `Wager posted ${wager.id}: ${wager.gameName} ${wager.mode} • ${stake.toLocaleString()} MMK (${u.name})`);
  saveDB();
  io.emit('wagers:updated');
  notifyAdminsPush({ title: `ကြေးပွဲအသစ် ${wager.id}`, body: `${wager.gameName} ${wager.mode} • ${stake.toLocaleString()} MMK (${u.name})` });
  res.json({ ok: true, wager });
});

function handleWagerJoin(req, res) {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w || (w.status !== 'OPEN' && !w.autoJoin)) {
    return res.status(400).json({ ok: false, error: 'ဤကြေးပွဲကို ဝင်ရောက်ယှဉ်ပြိုင်၍ မရတော့ပါ။' });
  }
  if (w.status !== 'OPEN') {
    return res.status(400).json({ ok: false, error: 'ဤကြေးပွဲတွင် ပြိုင်ဘက် ပြည့်သွားပါပြီ။' });
  }
  const u = req.authUser;
  const { ign, gameId, contactTelegram, contactPhone, note, heroB = null } = req.body || {};
  if (!ign || (!contactTelegram && !contactPhone)) {
    return res.status(400).json({ ok: false, error: 'သင့် IGN နှင့် ဆက်သွယ်ရန် Telegram/Phone ထည့်ပါ။' });
  }
  const normHeroB = heroB && typeof heroB === 'object'
    ? { key: String(heroB.key || ''), name: String(heroB.name || '').trim(), role: String(heroB.role || '').trim(), image: String(heroB.image || '').trim() }
    : { key: '', name: '', role: '', image: '' };

  const ch = {
    id: `CH-${Date.now().toString().slice(-5)}`,
    userId: u.userId,
    name: u.name,
    avatar: u.avatar || '/assets/images/tivo-logo.png',
    ign: String(ign).trim(),
    gameId: String(gameId || '').trim(),
    hero: normHeroB,
    contactTelegram: String(contactTelegram || '').trim(),
    contactPhone: String(contactPhone || '').trim(),
    note: String(note || '').trim(),
    createdAt: new Date().toISOString(),
  };

  w.challengers = w.challengers || [];
  w.challengers.unshift(ch);
  if (normHeroB.name) w.heroB = normHeroB;
  w.status = 'MATCHED';
  w.messages = w.messages || [];
  w.messages.push({
    id: `wm-join-${Date.now()}`,
    senderId: 'SYSTEM',
    senderName: 'TIVO Wager Arena',
    isAdmin: true,
    text: `${u.name} (IGN: ${ch.ign}${normHeroB.name ? ` • ${normHeroB.name}` : ''}) မှ Auto-Join ဝင်ရောက်စိန်ခေါ်လိုက်ပါပြီ! ဤ Match Room ထဲတွင် တိုက်ရိုက်စာပို့ပြီး ငွေလွှဲ/Room ညှိနှိုင်းနိုင်ပါသည်။`,
    createdAt: new Date().toISOString(),
  });
  saveDB();
  io.emit('wagers:updated');
  io.emit(`wager:room:${w.id}`, { wager: w });

  if (w.creatorUserId && w.creatorUserId !== 'ADMIN') {
    pushToUserInbox(w.creatorUserId, {
      title: `သင့်ကြေးပွဲ (${w.gameName} ${w.mode}) တွင် ပြိုင်ဘက်ဝင်လာပါပြီ!`,
      body: `${u.name} (${ch.ign}${normHeroB.name ? ` • ${normHeroB.name}` : ''}) — Match Room ဖွင့်ပြီး စကားပြောနိုင်ပါပြီ`,
      url: '/arena.html#wagers',
      type: 'wager',
    });
    notifyUsersPush({
      eventType: 'wager_update',
      prefKey: 'tournaments',
      targetUserId: w.creatorUserId,
      ctx: { game: w.gameName, mode: w.mode, preview: `${u.name} (${ch.ign}) မှ ${w.stakeMmk.toLocaleString()} MMK ကြေးပွဲသို့ Auto-Join ဝင်လာပါပြီ။` },
      url: '/arena.html#wagers',
    });
  }
  notifyAdminsPush({ title: `ကြေးပွဲ Match (${w.id})`, body: `${w.creatorName} vs ${u.name} • ${w.gameName} ${w.mode} (${w.stakeMmk.toLocaleString()} MMK)` });
  res.json({ ok: true, wager: w });
}

app.post('/api/wagers/:id/join', requireAuth, handleWagerJoin);
app.post('/api/wagers/:id/challenge', requireAuth, handleWagerJoin);

app.get('/api/wagers/:id/room', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false, error: 'ကြေးပွဲ မတွေ့ပါ။' });
  res.json({ ok: true, wager: w });
});

app.post('/api/wagers/:id/chat', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false, error: 'ကြေးပွဲ မတွေ့ပါ။' });
  const u = req.authUser;
  const text = String(req.body?.text || '').trim().slice(0, 600);
  const imageUrl = req.body?.imageBase64 ? (saveBase64Image(req.body.imageBase64, 'wgr-chat') || '') : '';
  if (!text && !imageUrl) return res.status(400).json({ ok: false, error: 'စာသား သို့မဟုတ် ပုံ ထည့်ပါ။' });
  const msg = {
    id: `wm-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    senderId: u.userId,
    senderName: u.name,
    avatar: u.avatar || '/assets/images/tivo-logo.png',
    isAdmin: false,
    text,
    imageUrl,
    createdAt: new Date().toISOString(),
  };
  w.messages = w.messages || [];
  w.messages.push(msg);
  if (w.messages.length > 200) w.messages = w.messages.slice(-200);
  saveDB();
  io.emit(`wager:chat:${w.id}`, msg);
  io.emit('wagers:updated');
  res.json({ ok: true, message: msg });
});

app.post('/api/wagers/:id/payment-proof', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false, error: 'ကြေးပွဲ မတွေ့ပါ။' });
  const u = req.authUser;
  const { amountMmk, bankName, txnId, note, slipBase64 } = req.body || {};
  const slipUrl = slipBase64 ? saveBase64Image(slipBase64, 'wgr-proof') : '';
  if (!slipUrl && !txnId) return res.status(400).json({ ok: false, error: 'ငွေလွှဲပြေစာပုံ သို့မဟုတ် Transaction ID ထည့်ပါ။' });
  const proof = {
    id: `WP-${Date.now().toString().slice(-5)}`,
    userId: u.userId,
    userName: u.name,
    amountMmk: Math.round(Number(amountMmk) || w.stakeMmk || 0),
    bankName: String(bankName || 'Direct Transfer / Escrow').trim(),
    txnId: String(txnId || '').trim().toUpperCase(),
    note: String(note || '').trim(),
    slipUrl,
    verifiedByAdmin: false,
    createdAt: new Date().toISOString(),
  };
  w.paymentProofs = w.paymentProofs || [];
  w.paymentProofs.unshift(proof);
  const sysMsg = {
    id: `wm-pf-${Date.now()}`,
    senderId: u.userId,
    senderName: u.name,
    avatar: u.avatar || '/assets/images/tivo-logo.png',
    isAdmin: false,
    isProof: true,
    text: `ငွေလွှဲအထောက်အထား တင်လိုက်ပါသည် — ${proof.amountMmk.toLocaleString()} MMK (${proof.bankName}${proof.txnId ? ` • Ref: ${proof.txnId}` : ''}) ${proof.note}`,
    imageUrl: slipUrl,
    createdAt: new Date().toISOString(),
  };
  w.messages = w.messages || [];
  w.messages.push(sysMsg);
  saveDB();
  io.emit(`wager:chat:${w.id}`, sysMsg);
  io.emit(`wager:room:${w.id}`, { wager: w });
  notifyAdminsPush({ title: `Wager Proof (${w.id})`, body: `${u.name} • ${proof.amountMmk.toLocaleString()} MMK` });
  res.json({ ok: true, proof });
});

app.post('/api/wagers/:id/wallet-escrow', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false, error: 'ကြေးပွဲ မတွေ့ပါ။' });
  const u = req.authUser;
  const amount = Math.round(Number(req.body?.amountMmk) || Number(w.stakeMmk) || 0);
  if (amount < 1000) return res.status(400).json({ ok: false, error: 'ကြေးပမာဏ မမှန်ကန်ပါ။' });
  const bal = Number(u.walletBalanceMmk || 0);
  if (bal < amount) {
    return res.status(400).json({ ok: false, error: `TIVO Wallet လက်ကျန်ငွေ (${bal.toLocaleString()} MMK) မလုံလောက်ပါ။` });
  }
  u.walletBalanceMmk = bal - amount;
  u.walletHistory = u.walletHistory || [];
  u.walletHistory.unshift({
    id: `wh-wgr-${Date.now()}`,
    type: 'DEBIT',
    amountMmk: amount,
    balanceAfter: u.walletBalanceMmk,
    note: `Wager Escrow Lock (${w.gameName} ${w.mode} • ${w.id})`,
    createdAt: new Date().toISOString(),
  });
  w.escrowLockedMmk = Number(w.escrowLockedMmk || 0) + amount;
  w.escrowContributors = w.escrowContributors || [];
  w.escrowContributors.push({ userId: u.userId, userName: u.name, amountMmk: amount, createdAt: new Date().toISOString() });
  const proof = {
    id: `WP-WAL-${Date.now().toString().slice(-5)}`,
    userId: u.userId,
    userName: u.name,
    amountMmk: amount,
    bankName: 'TIVO Wallet Escrow (Verified)',
    txnId: `WALLET-LOCK-${Date.now().toString().slice(-5)}`,
    note: 'TIVO Wallet မှ ကြေးငွေ အော်တိုထိန်းသိမ်းပြီး',
    slipUrl: '',
    verifiedByAdmin: true,
    createdAt: new Date().toISOString(),
  };
  w.paymentProofs = w.paymentProofs || [];
  w.paymentProofs.unshift(proof);
  const sysMsg = {
    id: `wm-esc-${Date.now()}`,
    senderId: u.userId,
    senderName: u.name,
    avatar: u.avatar || '/assets/images/tivo-logo.png',
    isAdmin: false,
    isProof: true,
    text: `TIVO Wallet မှ ကြေးငွေ ${amount.toLocaleString()} MMK ကို Admin Escrow ထဲ အောင်မြင်စွာ ထည့်သွင်းပြီးပါပြီ! (စုစုပေါင်း Escrow: ${w.escrowLockedMmk.toLocaleString()} MMK)`,
    imageUrl: '',
    createdAt: new Date().toISOString(),
  };
  w.messages = w.messages || [];
  w.messages.push(sysMsg);
  addLog('INFO', `Wager Escrow Locked ${w.id}: ${u.name} (${amount.toLocaleString()} MMK)`);
  saveDB();
  io.emit('wallet:updated', { userId: u.userId, balanceMmk: u.walletBalanceMmk });
  io.emit(`wager:chat:${w.id}`, sysMsg);
  io.emit(`wager:room:${w.id}`, { wager: w });
  io.emit('wagers:updated');
  notifyAdminsPush({ title: `Wager Escrow (${w.id})`, body: `${u.name} locked ${amount.toLocaleString()} MMK from Wallet` });
  res.json({ ok: true, wager: w, balanceMmk: u.walletBalanceMmk });
});

app.post('/api/wagers/:id/p2p-pay', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false, error: 'ကြေးပွဲ မတွေ့ပါ။' });
  const sender = req.authUser;
  const amount = Math.round(Number(req.body?.amountMmk) || Number(w.stakeMmk) || 0);
  const note = String(req.body?.note || '').trim().slice(0, 180);
  if (amount < 1000) return res.status(400).json({ ok: false, error: 'ငွေပမာဏ အနည်းဆုံး 1,000 MMK ထည့်ပါ။' });
  if (Number(sender.walletBalanceMmk || 0) < amount) return res.status(400).json({ ok: false, error: 'TIVO Card လက်ကျန်ငွေ မလုံလောက်ပါ။' });
  let targetUid = String(req.body?.targetUserId || '').trim();
  if (!targetUid) {
    const ch = (w.challengers || [])[0];
    targetUid = sender.userId === w.creatorUserId ? (ch?.userId || '') : (w.creatorUserId || '');
  }
  const receiver = (db.users || []).find((u) => u.userId === targetUid && u.userId !== sender.userId);
  if (!receiver) return res.status(400).json({ ok: false, error: 'တစ်ဖက်ကစားသမား အကောင့် မချိတ်ဆက်ရသေးပါ — Wallet Escrow ကို အသုံးပြုနိုင်ပါသည်။' });
  sender.walletBalanceMmk = Number(sender.walletBalanceMmk || 0) - amount;
  receiver.walletBalanceMmk = Number(receiver.walletBalanceMmk || 0) + amount;
  const ts = new Date().toISOString();
  sender.walletHistory = sender.walletHistory || [];
  sender.walletHistory.unshift({ id: `wh-p2p-s-${Date.now()}`, type: 'DEBIT', amountMmk: amount, balanceAfter: sender.walletBalanceMmk, note: `Wager Direct Pay → ${receiver.name} (${w.id})`, createdAt: ts });
  receiver.walletHistory = receiver.walletHistory || [];
  receiver.walletHistory.unshift({ id: `wh-p2p-r-${Date.now()}`, type: 'CREDIT', amountMmk: amount, balanceAfter: receiver.walletBalanceMmk, note: `Wager Direct Pay ← ${sender.name} (${w.id})`, createdAt: ts });
  const msg = {
    id: `wm-p2p-${Date.now()}`, senderId: sender.userId, senderName: sender.name, avatar: sender.avatar || '/assets/images/tivo-logo.png',
    isAdmin: false, isProof: true,
    text: `TIVO Card ဖြင့် ${receiver.name} ထံ ${amount.toLocaleString()} MMK တိုက်ရိုက်ပေးချေပြီးပါပြီ!${note ? ` (${note})` : ''}`,
    imageUrl: '', createdAt: ts,
  };
  w.messages = w.messages || [];
  w.messages.push(msg);
  addLog('INFO', `Wager P2P Pay ${w.id}: ${sender.name} -> ${receiver.name} (${amount.toLocaleString()} MMK)`);
  saveDB();
  io.emit('wallet:updated', { userId: sender.userId, balanceMmk: sender.walletBalanceMmk });
  io.emit('wallet:updated', { userId: receiver.userId, balanceMmk: receiver.walletBalanceMmk });
  io.emit(`wager:chat:${w.id}`, msg);
  io.emit(`wager:room:${w.id}`, { wager: w });
  pushToUserInbox(receiver.userId, { title: `ကြေးပွဲငွေဝင် (+${amount.toLocaleString()} MMK)`, body: `${sender.name} မှ ${w.gameName} ${w.mode} အတွက် ပေးချေလိုက်ပါသည်`, url: '/arena.html#wagers', type: 'wager' });
  res.json({ ok: true, balanceMmk: sender.walletBalanceMmk, wager: w });
});

app.post('/api/wagers/:id/cancel', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id && x.creatorUserId === req.authUser.userId);
  if (!w) return res.status(404).json({ ok: false });
  w.status = 'CANCELLED'; saveDB(); io.emit('wagers:updated'); res.json({ ok: true });
});

// User Request -> Admin Hosted Wager
app.post('/api/wager-requests', requireAuth, (req, res) => {
  const u = req.authUser;
  const { gameKey = 'mlbb', mode = '1vs1', stakeMmk, heroName = '', ign = '', contactTelegram = '', contactPhone = '', scheduleTime = '', note = '' } = req.body || {};
  const stake = Math.round(Number(stakeMmk) || 0);
  if (stake < 1000 || !ign) return res.status(400).json({ ok: false, error: 'ကြေးပမာဏနှင့် IGN ဖြည့်ပါ။' });
  const reqItem = {
    id: `WREQ-${Date.now().toString().slice(-6)}`,
    userId: u.userId,
    userName: u.name,
    gameKey: String(gameKey).toLowerCase(),
    mode: sanitizeWagerMode(mode),
    stakeMmk: stake,
    heroName: String(heroName).trim(),
    ign: String(ign).trim(),
    contactTelegram: String(contactTelegram).trim(),
    contactPhone: String(contactPhone).trim(),
    scheduleTime: String(scheduleTime).trim(),
    note: String(note).trim(),
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };
  db.wagerRequests = db.wagerRequests || [];
  db.wagerRequests.unshift(reqItem);
  saveDB();
  io.emit('admin:new-wager-request', reqItem);
  notifyAdminsPush({ title: `Admin ကြေးပွဲတောင်းဆိုမှု (${reqItem.gameKey.toUpperCase()} ${reqItem.mode})`, body: `${u.name} (${reqItem.ign}) • ${stake.toLocaleString()} MMK` });
  res.json({ ok: true, request: reqItem });
});

// LIVE, HIGHLIGHTS & SUPPORT
app.get('/api/live/state', (req, res) => {
  const authUser = getAuthUser(req);
  const uid = authUser?.userId || req.query.userId || '';
  computeReactionSummary(db.regularLive); computeReactionSummary(db.liveMatch);
  const safeReg = { ...db.regularLive, myReaction: uid ? db.regularLive.userReactions?.[uid] || null : null }; delete safeReg.userReactions;
  const safeMatch = { ...db.liveMatch, myReaction: uid ? db.liveMatch.userReactions?.[uid] || null : null }; delete safeMatch.userReactions; delete safeMatch.multistream;
  res.json({ ok: true, regularLive: safeReg, liveMatch: safeMatch, regularComments: (db.regularComments || []).slice(-120), comments: (db.comments || []).slice(-120), viewers: Math.max(1, liveViewerSockets.size), ban: getActiveBan(uid) });
});

// =========================================================================
// v28.0 3-PILLAR LIVE ARCHITECTURE (ADMIN / USER / OPEN OFFICIAL STUDIO + ZERO GHOST LIVES)
// =========================================================================
const activeRoomStreams = new Map();    // legacy MSE fallback
const studioPairRooms = new Map();      // pairCode -> { hostSocketId, camSocketIds: Set, createdAt }
const activeBroadcastHosts = new Map(); // roomId -> { hostSocketId, viewers: Set, startedAt, lastPingAt }

function getStudioConfig() {
  db.studioConfig = {
    accessMode: 'open', // 'open' | 'approval' | 'key_only' | 'closed'
    allowUserHighlights: true,
    maxConcurrentLives: 20,
    bannedStreamerIds: [],
    ...(db.studioConfig || {}),
  };
  if (!Array.isArray(db.studioConfig.bannedStreamerIds)) db.studioConfig.bannedStreamerIds = [];
  return db.studioConfig;
}

function isExternalLinkRoom(rm) {
  if (!rm) return false;
  const u = String(rm.streamUrl || rm.youtubeUrl || rm.facebookUrl || rm.tiktokUrl || '').trim();
  return Boolean(u && /^https?:\/\//i.test(u));
}

function isRoomTrulyLive(rm) {
  if (!rm || !rm.isLive) return false;
  if (rm.approvalStatus === 'pending' || rm.approvalStatus === 'rejected') return false;
  if (isExternalLinkRoom(rm)) return true;
  // Studio / WebRTC room MUST have a live connected broadcaster socket! (ZERO ghost/stopped rooms ever shown!)
  const h = activeBroadcastHosts.get(rm.id);
  if (!h || !h.hostSocketId) return false;
  return Boolean(io.sockets.sockets.get(h.hostSocketId));
}

function purgeDeadStudioRooms(reason = 'auto-sweep', alsoResetLegacy = false) {
  let changed = false;
  const before = (db.liveRooms || []).length;
  db.liveRooms = (db.liveRooms || []).filter((rm) => {
    if (!rm) return false;
    // Keep pending approval rooms up to 20 mins so Admin can approve them
    if (rm.approvalStatus === 'pending') {
      const ageMs = Date.now() - new Date(rm.createdAt || Date.now()).getTime();
      if (ageMs > 20 * 60 * 1000) return false;
      return true;
    }
    if (!rm.isLive) return false;
    if (isExternalLinkRoom(rm)) return true;
    // Drop any WebRTC/Studio room whose host socket is gone!
    const h = activeBroadcastHosts.get(rm.id);
    if (!h || !h.hostSocketId || !io.sockets.sockets.get(h.hostSocketId)) {
      activeBroadcastHosts.delete(rm.id);
      return false;
    }
    return true;
  });
  if ((db.liveRooms || []).length !== before) changed = true;

  // Clear stale legacy recordLiveActive if no live stream exists
  if (db.liveMatch && db.liveMatch.recordLiveActive && !activeRecordLiveStream) {
    db.liveMatch.recordLiveActive = false;
    if (!db.liveMatch.streamUrl) db.liveMatch.isLive = false;
    changed = true;
  }
  if (alsoResetLegacy) {
    if (db.liveMatch && db.liveMatch.isLive) { db.liveMatch.isLive = false; db.liveMatch.recordLiveActive = false; changed = true; }
    if (db.regularLive && db.regularLive.isLive) { db.regularLive.isLive = false; changed = true; }
  }
  if (changed) {
    saveDB();
    broadcastLiveRooms();
    if (alsoResetLegacy) {
      io.emit('live:match-updated', { ...db.liveMatch, multistream: undefined, userReactions: undefined });
      io.emit('regular-live:updated', { ...db.regularLive, userReactions: undefined });
    }
    addLog('INFO', `Purged stopped/stale live rooms (${reason})`);
  }
  return changed;
}

// Run startup & periodic zombie-live sweeper every 15s so stopped lives NEVER remain visible!
setTimeout(() => purgeDeadStudioRooms('startup'), 3000);
setInterval(() => purgeDeadStudioRooms('interval-sweep'), 15000);


// =========================================================================
// v39.0 DEDICATED LIVE STUDIO ACCOUNTS (ENGLISH ST-XXXXXX IDs), BANS, APPEALS & AI
// Strictly separated from User Accounts (TV-XXXXXX)
// =========================================================================
function generateStudioId() {
  const existing = new Set((db.studioAccounts || []).map((x) => x.studioId));
  for (let i = 0; i < 500; i++) {
    const id = 'ST-' + String(100000 + Math.floor(Math.random() * 899999));
    if (!existing.has(id)) return id;
  }
  return 'ST-' + Date.now().toString().slice(-6);
}

function getActiveStudioBan(studioId) {
  if (!studioId) return null;
  db.studioBans = Array.isArray(db.studioBans) ? db.studioBans : [];
  const ban = db.studioBans.find((b) => b.studioId === studioId);
  if (!ban) return null;
  if (!ban.permanent && ban.expiresAt && new Date(ban.expiresAt).getTime() <= Date.now()) {
    db.studioBans = db.studioBans.filter((b) => b.studioId !== studioId);
    saveDB();
    return null;
  }
  return ban;
}

function sanitizeStudioAccount(sa) {
  if (!sa) return null;
  const chKey = `ch-${String(sa.studioId || '').replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const followersCount = Array.isArray(db.channelFollowers?.[chKey]) ? db.channelFollowers[chKey].length : 0;
  return {
    studioId: sa.studioId,
    channelName: sa.channelName || 'Creator',
    handle: sa.handle || sa.studioId.toLowerCase(),
    category: sa.category || 'Gaming Creator',
    email: sa.email || '',
    phone: sa.phone || '',
    avatar: sa.avatar || '/assets/images/studio-logo.png?v=450',
    studioBio: sa.studioBio || '',
    mlbbId: sa.mlbbId || '',
    lang: sa.lang || 'my',
    studioVerified: Boolean(sa.studioVerified),
    studioVerifiedCode: sa.studioVerifiedCode || '',
    studioVerifiedCategory: sa.studioVerifiedCategory || '',
    completedLives: Number(sa.completedLives || 0),
    followersCount,
    securityShieldActive: Boolean(sa.studioVerified),
    linkedTivoUserId: sa.linkedTivoUserId || '',
    clientVersion: sa.clientVersion || '42.0.0',
    lastDevice: sa.lastDevice || 'Web Studio',
    lastSeenAt: sa.lastSeenAt || sa.createdAt || '',
    permissions: {
      canGoLive: sa.permissions?.canGoLive !== false,
      canUploadHighlights: sa.permissions?.canUploadHighlights !== false,
      canUseAi: sa.permissions?.canUseAi !== false,
      requireLiveApproval: Boolean(sa.permissions?.requireLiveApproval),
    },
    unreadInbox: (sa.inbox || []).filter((n) => !n.read).length,
    createdAt: sa.createdAt || '',
  };
}

function createSessionForStudio(sa) {
  db.studioSessions = Array.isArray(db.studioSessions) ? db.studioSessions : [];
  const token = 'st_' + crypto.randomBytes(28).toString('hex');
  db.studioSessions.unshift({ token, studioId: sa.studioId, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 90 * 86400000).toISOString() });
  if (db.studioSessions.length > 800) db.studioSessions = db.studioSessions.slice(0, 800);
  saveDB();
  return token;
}

function getAuthStudioAccount(req) {
  const raw = String(req?.headers?.['x-studio-token'] || req?.headers?.authorization || '').trim();
  const tok = raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw;
  if (!tok || !tok.startsWith('st_')) return null;
  const sess = (db.studioSessions || []).find((s) => s.token === tok);
  if (!sess) return null;
  if (sess.expiresAt && new Date(sess.expiresAt).getTime() < Date.now()) return null;
  return (db.studioAccounts || []).find((a) => a.studioId === sess.studioId) || null;
}

function pushToStudioInbox(targetStudioId, item) {
  const entry = {
    id: `sinb-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    title: item.title || 'TIVO STUDIO',
    body: item.body || '',
    url: item.url || '/studio.html',
    type: item.type || 'info',
    translations: item.translations || null,
    read: false,
    createdAt: new Date().toISOString(),
  };
  const targets = targetStudioId ? (db.studioAccounts || []).filter((a) => a.studioId === targetStudioId) : (db.studioAccounts || []);
  targets.forEach((a) => {
    a.inbox = Array.isArray(a.inbox) ? a.inbox : [];
    a.inbox.unshift(entry);
    if (a.inbox.length > 60) a.inbox = a.inbox.slice(0, 60);
    io.emit(`studio-inbox:${a.studioId}`, entry);
  });
  saveDB();
  return targets.length;
}

function requireStudioAccount(req, res, next) {
  const sa = getAuthStudioAccount(req);
  if (!sa) return res.status(401).json({ ok: false, error: 'TIVO STUDIO အကောင့် ဝင်ရောက်ပါ' });
  req.studioAccount = sa;
  return next();
}

// Studio Registration (Completely separate from User Registration — issues English ST-XXXXXX ID!)
app.post('/api/studio/auth/register', async (req, res) => {
  const b = req.body || {};
  const channelName = String(b.channelName || b.name || '').trim();
  const cleanEmail = String(b.email || '').trim().toLowerCase();
  const phone = String(b.phone || '').trim();
  const category = String(b.category || 'Gaming Creator').trim().slice(0, 48);
  const password = String(b.password || '');
  const rawHandle = String(b.handle || channelName).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
  if (channelName.length < 2) return res.status(400).json({ ok: false, error: 'Studio Channel အမည် အနည်းဆုံး ၂ လုံး ထည့်ပါ' });
  if (!cleanEmail || !cleanEmail.includes('@')) return res.status(400).json({ ok: false, error: 'Email လိပ်စာ မှန်ကန်စွာ ထည့်ပါ' });
  if (password.length < 6) return res.status(400).json({ ok: false, error: 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ' });
  db.studioAccounts = Array.isArray(db.studioAccounts) ? db.studioAccounts : [];
  if (db.studioAccounts.some((a) => a.email === cleanEmail)) {
    return res.status(400).json({ ok: false, error: 'ဤ Email ဖြင့် Studio အကောင့် ဖွင့်ထားပြီးဖြစ်ပါသည်' });
  }
  const studioId = generateStudioId();
  const acc = {
    studioId,
    channelName,
    handle: rawHandle || studioId.toLowerCase(),
    category,
    email: cleanEmail,
    phone,
    passwordHash: await bcrypt.hash(password, 10),
    avatar: '/assets/images/studio-logo.png?v=450',
    studioBio: '',
    mlbbId: '',
    lang: ['my', 'en', 'th', 'zh', 'ja', 'ko', 'vi', 'id', 'ms', 'hi', 'es', 'fr'].includes(b.lang) ? b.lang : 'my',
    studioVerified: false,
    studioVerifiedCode: '',
    studioVerifiedCategory: '',
    completedLives: 0,
    inbox: [{ id: `sinb-w-${Date.now()}`, title: 'Welcome to TIVO STUDIO', body: `Your Official English Creator ID is ${studioId}.`, url: '/studio.html', type: 'system', read: false, createdAt: new Date().toISOString() }],
    createdAt: new Date().toISOString(),
  };
  db.studioAccounts.unshift(acc);
  saveDB();
  const token = createSessionForStudio(acc);
  addLog('INFO', `New TIVO STUDIO Creator account registered: ${acc.channelName} (${studioId})`);
  io.emit('admin:studio-changed', { type: 'register', studioId });
  res.json({ ok: true, token, studioAccount: sanitizeStudioAccount(acc) });
});

app.post('/api/studio/auth/login', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const acc = (db.studioAccounts || []).find((a) => a.email === cleanEmail || a.studioId.toLowerCase() === cleanEmail);
  if (!acc || !acc.passwordHash || !(await bcrypt.compare(password, acc.passwordHash))) {
    return res.status(401).json({ ok: false, error: 'Studio Email (သို့) ID နှင့် Password မမှန်ကန်ပါ' });
  }
  const token = createSessionForStudio(acc);
  const ban = getActiveStudioBan(acc.studioId);
  if (acc.studioVerified) {
    const ip = getClientIp(req) || 'Unknown';
    pushToStudioInbox(acc.studioId, { title: 'Verified Studio Login Alert', body: `New login detected on ${acc.studioId} (${ip}).`, url: '/studio.html', type: 'security' });
  }
  const pendingAppeal = (db.studioAppeals || []).find((ap) => ap.studioId === acc.studioId && ap.status === 'PENDING') || null;
  res.json({ ok: true, token, studioAccount: sanitizeStudioAccount(acc), ban, pendingAppeal });
});

app.post('/api/studio/auth/google', async (req, res) => {
  const { credential, accessToken, lang } = req.body || {};
  if (!credential && !accessToken) return res.status(400).json({ ok: false, error: 'Google credential missing' });
  try {
    let payload = null;
    if (credential) {
      const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      payload = await resp.json();
      if (!resp.ok || !payload.email) return res.status(401).json({ ok: false, error: 'Google token invalid' });
    } else {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${accessToken}` } });
      payload = await resp.json();
      if (!resp.ok || !payload.email) return res.status(401).json({ ok: false, error: 'Google access token invalid' });
    }
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    db.studioAccounts = Array.isArray(db.studioAccounts) ? db.studioAccounts : [];
    let acc = db.studioAccounts.find((a) => a.email === cleanEmail);
    if (!acc) {
      const studioId = generateStudioId();
      const chName = String(payload.name || cleanEmail.split('@')[0] || 'Creator').trim();
      acc = {
        studioId,
        channelName: chName,
        handle: chName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) || studioId.toLowerCase(),
        category: 'Gaming Creator',
        email: cleanEmail,
        phone: '',
        passwordHash: '',
        avatar: payload.picture || '/assets/images/studio-logo.png?v=450',
        studioBio: '',
        mlbbId: '',
        lang: ['my', 'en', 'th', 'zh', 'ja', 'ko', 'vi', 'id', 'ms', 'hi', 'es', 'fr'].includes(lang) ? lang : 'my',
        studioVerified: false,
        studioVerifiedCode: '',
        studioVerifiedCategory: '',
        completedLives: 0,
        inbox: [{ id: `sinb-w-${Date.now()}`, title: 'Welcome to TIVO STUDIO', body: `Your Official English Creator ID is ${studioId}.`, url: '/studio.html', type: 'system', read: false, createdAt: new Date().toISOString() }],
        createdAt: new Date().toISOString(),
      };
      db.studioAccounts.unshift(acc);
      saveDB();
    }
    const token = createSessionForStudio(acc);
    const ban = getActiveStudioBan(acc.studioId);
    const pendingAppeal = (db.studioAppeals || []).find((ap) => ap.studioId === acc.studioId && ap.status === 'PENDING') || null;
    res.json({ ok: true, token, studioAccount: sanitizeStudioAccount(acc), ban, pendingAppeal });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || 'Google Studio Auth Error' });
  }
});


// =========================================================================
// v41.0 GITHUB-STYLE OAUTH: "CONTINUE WITH TIVO SHOP ACCOUNT" -> DISTINCT ST-ID PROFILE!
// Even if the same Gmail is used, the Studio account has a SEPARATE ST-XXXXXX ID & Channel Name!
// =========================================================================
app.post('/api/studio/auth/tivo-oauth-preview', (req, res) => {
  const tivoToken = String(req.body?.tivoToken || '').trim();
  const u = tivoToken ? getAuthUser({ headers: { authorization: `Bearer ${tivoToken}` } }) : null;
  if (!u) return res.status(401).json({ ok: false, error: 'TIVO SHOP အကောင့် ဝင်ထားရန် လိုအပ်ပါသည်' });
  db.studioAccounts = Array.isArray(db.studioAccounts) ? db.studioAccounts : [];
  const existing = db.studioAccounts.find((a) => a.linkedTivoUserId === u.userId || (u.email && a.email === u.email));
  res.json({
    ok: true,
    tivoUser: { userId: u.userId, name: u.name, email: u.email, avatar: u.avatar || '/assets/images/tivo-logo.png?v=450' },
    linkedStudio: existing ? sanitizeStudioAccount(existing) : null,
    suggestedChannelName: existing ? existing.channelName : `${String(u.name || 'Creator').trim()} Studio`,
    suggestedHandle: existing ? existing.handle : `${String(u.name || 'creator').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 14) || 'creator'}_live`,
  });
});

app.post('/api/studio/auth/tivo-oauth-authorize', (req, res) => {
  const b = req.body || {};
  const tivoToken = String(b.tivoToken || '').trim();
  const u = tivoToken ? getAuthUser({ headers: { authorization: `Bearer ${tivoToken}` } }) : null;
  if (!u) return res.status(401).json({ ok: false, error: 'TIVO SHOP အကောင့် ဝင်ထားရန် လိုအပ်ပါသည်' });

  db.studioAccounts = Array.isArray(db.studioAccounts) ? db.studioAccounts : [];
  let acc = db.studioAccounts.find((a) => a.linkedTivoUserId === u.userId || (u.email && a.email === u.email));
  if (!acc) {
    let chName = String(b.channelName || '').trim();
    if (chName.length < 2) chName = `${String(u.name || 'Creator').trim()} Studio`;
    // Enforce distinct Studio Channel Name from TIVO SHOP User Name!
    if (chName.toLowerCase() === String(u.name || '').trim().toLowerCase()) {
      chName = `${chName} Studio`;
    }
    const studioId = generateStudioId();
    const handle = String(b.handle || chName).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || studioId.toLowerCase();
    acc = {
      studioId,
      linkedTivoUserId: u.userId,
      channelName: chName,
      handle,
      category: String(b.category || 'Gaming Creator').trim().slice(0, 48),
      email: u.email || '',
      phone: u.phone || '',
      passwordHash: '',
      avatar: u.avatar || '/assets/images/studio-logo.png?v=450',
      studioBio: '',
      mlbbId: u.mlbbId || '',
      lang: u.lang || 'my',
      studioVerified: false,
      studioVerifiedCode: '',
      studioVerifiedCategory: '',
      completedLives: 0,
      inbox: [{ id: `sinb-oauth-${Date.now()}`, title: 'TIVO SHOP Account Connected', body: `Authorized via TIVO SHOP (${u.userId}). Your distinct Creator ID is ${studioId}.`, url: '/studio.html', type: 'system', read: false, createdAt: new Date().toISOString() }],
      createdAt: new Date().toISOString(),
    };
    db.studioAccounts.unshift(acc);
    saveDB();
    io.emit('admin:studio-changed', { type: 'oauth-register', studioId });
    addLog('INFO', `Studio Creator ${acc.channelName} (${studioId}) authorized via TIVO SHOP OAuth (${u.userId})`);
  } else {
    acc.linkedTivoUserId = u.userId;
    saveDB();
  }
  const token = createSessionForStudio(acc);
  const ban = getActiveStudioBan(acc.studioId);
  const pendingAppeal = (db.studioAppeals || []).find((ap) => ap.studioId === acc.studioId && ap.status === 'PENDING') || null;
  res.json({ ok: true, token, studioAccount: sanitizeStudioAccount(acc), ban, pendingAppeal });
});

app.get('/api/studio/auth/me', requireStudioAccount, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const sa = req.studioAccount;
  const cv = String(req.headers['x-studio-version'] || '').trim().replace(/^v/i, '').slice(0, 24);
  const dev = String(req.headers['x-studio-device'] || '').trim().slice(0, 48);
  let dirty = false;
  if (cv && sa.clientVersion !== cv) { sa.clientVersion = cv; dirty = true; }
  if (dev && sa.lastDevice !== dev) { sa.lastDevice = dev; dirty = true; }
  if (!sa.lastSeenAt || (Date.now() - new Date(sa.lastSeenAt).getTime() > 60000)) { sa.lastSeenAt = new Date().toISOString(); dirty = true; }
  if (dirty) saveDB();
  const ban = getActiveStudioBan(sa.studioId);
  const pendingAppeal = (db.studioAppeals || []).find((ap) => ap.studioId === sa.studioId && ap.status === 'PENDING') || null;
  res.json({ ok: true, studioAccount: sanitizeStudioAccount(sa), ban, pendingAppeal, inbox: (sa.inbox || []).slice(0, 40) });
});

app.post('/api/studio/profile', requireStudioAccount, (req, res) => {
  const sa = req.studioAccount;
  const b = req.body || {};
  if (b.channelName && String(b.channelName).trim().length >= 2) sa.channelName = String(b.channelName).trim().slice(0, 60);
  if (b.name && String(b.name).trim().length >= 2) sa.channelName = String(b.name).trim().slice(0, 60);
  if (b.handle) sa.handle = String(b.handle).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || sa.handle;
  if (b.category) sa.category = String(b.category).trim().slice(0, 48);
  if (b.phone !== undefined) sa.phone = String(b.phone).trim().slice(0, 32);
  if (b.mlbbId !== undefined) sa.mlbbId = String(b.mlbbId).trim().slice(0, 40);
  if (b.studioBio !== undefined) sa.studioBio = String(b.studioBio).trim().slice(0, 260);
  if (b.lang && ['my', 'en', 'th', 'zh', 'ja', 'ko', 'vi', 'id', 'ms', 'hi', 'es', 'fr'].includes(b.lang)) sa.lang = b.lang;
  if (b.avatarBase64) { const sv = saveBase64Image(b.avatarBase64, 'st-av'); if (sv) sa.avatar = sv; }
  saveDB();
  res.json({ ok: true, studioAccount: sanitizeStudioAccount(sa) });
});

app.post('/api/studio/change-password', requireStudioAccount, async (req, res) => {
  const sa = req.studioAccount;
  const { currentPassword = '', newPassword = '' } = req.body || {};
  if (String(newPassword).length < 6) return res.status(400).json({ ok: false, error: 'Password အသစ် အနည်းဆုံး ၆ လုံး ထည့်ပါ' });
  if (sa.passwordHash && !(await bcrypt.compare(String(currentPassword), sa.passwordHash))) {
    return res.status(400).json({ ok: false, error: 'လက်ရှိ Password မမှန်ကန်ပါ' });
  }
  sa.passwordHash = await bcrypt.hash(String(newPassword), 10);
  saveDB();
  res.json({ ok: true });
});

app.post('/api/studio/appeal', requireStudioAccount, (req, res) => {
  const sa = req.studioAccount;
  const ban = getActiveStudioBan(sa.studioId);
  if (!ban) return res.status(400).json({ ok: false, error: 'သင့် Studio အကောင့်သည် လက်ရှိ Block ခံထားရခြင်း မရှိပါ' });
  db.studioAppeals = Array.isArray(db.studioAppeals) ? db.studioAppeals : [];
  const existing = db.studioAppeals.find((a) => a.studioId === sa.studioId && a.status === 'PENDING');
  if (existing) return res.status(400).json({ ok: false, error: 'သင့်အယူခံတင်သွင်းချက်ကို Admin စစ်ဆေးနေဆဲဖြစ်ပါသည်', appeal: existing });
  const message = String(req.body?.message || '').trim().slice(0, 1200);
  if (!message) return res.status(400).json({ ok: false, error: 'အယူခံဝင်ရသည့် အကြောင်းပြချက် ရေးထည့်ပါ' });
  const proofUrl = req.body?.proofBase64 ? (saveBase64Image(req.body.proofBase64, 'st-appeal') || '') : '';
  const ap = {
    id: `SAP-${Date.now().toString().slice(-6)}`,
    studioId: sa.studioId,
    channelName: sa.channelName,
    email: sa.email,
    banReason: ban.reason || '',
    permanent: Boolean(ban.permanent),
    message,
    contact: String(req.body?.contact || sa.phone || sa.email || '').trim().slice(0, 120),
    proofUrl,
    status: 'PENDING',
    adminNote: '',
    createdAt: new Date().toISOString(),
  };
  db.studioAppeals.unshift(ap);
  saveDB();
  addLog('INFO', `Studio Appeal submitted by ${sa.channelName} (${sa.studioId})`);
  io.emit('admin:studio-changed', { type: 'appeal', studioId: sa.studioId });
  res.json({ ok: true, appeal: ap });
});

app.post('/api/studio/inbox/read', requireStudioAccount, (req, res) => {
  (req.studioAccount.inbox || []).forEach((n) => { n.read = true; });
  saveDB();
  res.json({ ok: true });
});

// Dedicated Studio Support Thread (THR-ST-XXXXXX)
app.get('/api/studio/support/thread', requireStudioAccount, (req, res) => {
  const sa = req.studioAccount;
  let thread = (db.supportThreads || []).find((t) => t.userId === sa.studioId);
  if (!thread) {
    thread = { id: `THR-${sa.studioId}`, userId: sa.studioId, userName: `[STUDIO] ${sa.channelName}`, isStudio: true, aiEnabled: true, escalated: false, unreadByAdmin: 0, messages: [{ id: `ms-w-${Date.now()}`, sender: 'ai', senderName: 'TIVO Studio Support', text: 'မင်္ဂလာပါ! TIVO STUDIO Creator Support စင်တာမှ ကြိုဆိုပါတယ်။', createdAt: new Date().toISOString() }], updatedAt: new Date().toISOString() };
    db.supportThreads = Array.isArray(db.supportThreads) ? db.supportThreads : [];
    db.supportThreads.unshift(thread);
    saveDB();
  }
  res.json({ ok: true, thread });
});

app.post('/api/studio/support/message', requireStudioAccount, (req, res) => {
  const sa = req.studioAccount;
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ ok: false, error: 'စာသား ထည့်ပါ' });
  let thread = (db.supportThreads || []).find((t) => t.userId === sa.studioId);
  if (!thread) {
    thread = { id: `THR-${sa.studioId}`, userId: sa.studioId, userName: `[STUDIO] ${sa.channelName}`, isStudio: true, aiEnabled: true, escalated: false, unreadByAdmin: 0, messages: [], updatedAt: new Date().toISOString() };
    db.supportThreads.unshift(thread);
  }
  thread.messages.push({ id: `ms-u-${Date.now()}`, sender: 'user', senderName: `${sa.channelName} (${sa.studioId})`, text, createdAt: new Date().toISOString() });
  thread.unreadByAdmin = (thread.unreadByAdmin || 0) + 1;
  thread.updatedAt = new Date().toISOString();
  saveDB();
  io.emit('support:updated', { threadId: thread.id });
  res.json({ ok: true, thread });
});

// Dedicated Studio TIVO AI + Multilingual Voice (authenticated with Studio Token!)
app.post('/api/studio/ai', requireStudioActor, async (req, res) => {
  const aiCfg = db.aiConfig || { enabled: true, visionEnabled: true };
  if (aiCfg.enabled === false) return res.status(503).json({ ok: false, error: 'TIVO AI ကို ယာယီပိတ်ထားပါသည်' });
  if (req.studioAccount?.permissions?.canUseAi === false) return res.status(403).json({ ok: false, error: 'သင့် Studio အကောင့်အတွက် TIVO AI သုံးခွင့်ကို ယာယီပိတ်ထားပါသည်' });
  const { text = '', imageBase64 = '', lang = 'my', history = [] } = req.body || {};
  const hasImg = String(imageBase64 || '').startsWith('data:image/');
  if (!String(text).trim() && !hasImg) return res.status(400).json({ ok: false, error: 'မေးခွန်း သို့မဟုတ် ပုံ ထည့်ပါ' });
  try {
    const out = await groqAi.generateContextualAiReply({
      userText: text, imageBase64: hasImg ? imageBase64 : '', history: Array.isArray(history) ? history.slice(-8) : [],
      page: 'studio', userName: `${req.studioAccount?.channelName || req.streamerLabel || 'Creator'} (${req.studioAccount?.studioId || req.streamerUserId || 'STUDIO'})`, lang: lang || req.studioAccount?.lang || 'my',
      ctx: { customKnowledge: aiCfg.customKnowledge || '', activeLives: (db.liveRooms || []).filter(isRoomTrulyLive).length },
    }, getEnvRuntime());
    res.json({ ok: true, reply: out.text, provider: out.provider });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || 'AI error' });
  }
});

app.post('/api/studio/tts', requireStudioActor, async (req, res) => {
  try {
    const rawText = String(req.body?.text || '').trim();
    const chunks = splitTtsChunks(rawText, 155);
    if (!chunks.length) return res.status(400).json({ ok: false, error: 'No text' });
    const reqLang = String(req.body?.lang || 'my').toLowerCase();
    const tl = /[\u1000-\u109F]/.test(rawText) ? 'my' : /[\u0E00-\u0E7F]/.test(rawText) ? 'th' : /[\u3040-\u30FF]/.test(rawText) ? 'ja' : /[\uAC00-\uD7AF]/.test(rawText) ? 'ko' : /[\u4E00-\u9FFF]/.test(rawText) ? 'zh-CN' : ({ my: 'my', en: 'en', th: 'th', zh: 'zh-CN', ja: 'ja', ko: 'ko', vi: 'vi', id: 'id', ms: 'ms', hi: 'hi', es: 'es', fr: 'fr' }[reqLang] || 'en');
    const buffers = [];
    for (const chunk of chunks) {
      const upstream = await fetch(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunk)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36', Referer: 'https://translate.google.com/' },
      });
      if (upstream.ok) buffers.push(Buffer.from(await upstream.arrayBuffer()));
    }
    if (!buffers.length) return res.status(502).json({ ok: false, error: 'TTS failed' });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.send(Buffer.concat(buffers));
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Dedicated Admin TIVO AI Command Assistant (User + Studio + Admin AI Everywhere!)
app.post('/api/admin/ai/intelligence', requireAdmin, (req, res) => {
  const st = getAiIntelState();
  const { action = 'add', text = '' } = req.body || {};
  if (action === 'clear') st.learnedFacts = [];
  else if (String(text).trim()) { st.learnedFacts.unshift({ id: `f-${Date.now()}`, text: String(text).trim().slice(0, 260), createdAt: new Date().toISOString() }); st.learnedFacts = st.learnedFacts.slice(0, 30); }
  saveDB();
  res.json({ ok: true, aiIntelligence: { ...st, maturity: getAiMaturityLevel(st.totalChats) } });
});

app.post('/api/admin/ai/assist', requireAdmin, async (req, res) => {
  const { text = '', imageBase64 = '', lang = 'my', history = [] } = req.body || {};
  const hasImg = String(imageBase64 || '').startsWith('data:image/');
  if (!String(text).trim() && !hasImg) return res.status(400).json({ ok: false, error: 'မေးခွန်း သို့မဟုတ် ပုံ ထည့်ပါ' });
  try {
    const summary = `Platform Stats: ${(db.users || []).length} Users, ${(db.studioAccounts || []).length} Studio Creators, ${(db.liveRooms || []).filter(isRoomTrulyLive).length} Active Lives, ${(db.orders || []).filter((o) => o.status === 'PENDING').length} Pending Orders, ${(db.deposits || []).filter((d) => d.status === 'PENDING').length} Pending Deposits, ${(db.studioBans || []).length} Blocked Studios, ${(db.bans || []).length} Blocked Users.`;
    const out = await groqAi.generateContextualAiReply({
      userText: text, imageBase64: hasImg ? imageBase64 : '', history: Array.isArray(history) ? history.slice(-8) : [],
      page: 'admin', userName: 'TIVO Admin', lang: lang || 'my',
      ctx: { customKnowledge: `${summary}\n${db.aiConfig?.customKnowledge || ''}` },
    }, getEnvRuntime());
    res.json({ ok: true, reply: out.text, provider: out.provider });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || 'Admin AI error' });
  }
});

app.post('/api/admin/ai/tts', requireAdmin, async (req, res) => {
  try {
    const rawText = String(req.body?.text || '').trim();
    const chunks = splitTtsChunks(rawText, 155);
    if (!chunks.length) return res.status(400).json({ ok: false, error: 'No text' });
    const tl = /[\u1000-\u109F]/.test(rawText) ? 'my' : 'en';
    const buffers = [];
    for (const chunk of chunks) {
      const upstream = await fetch(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunk)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36', Referer: 'https://translate.google.com/' },
      });
      if (upstream.ok) buffers.push(Buffer.from(await upstream.arrayBuffer()));
    }
    if (!buffers.length) return res.status(502).json({ ok: false, error: 'TTS failed' });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.send(Buffer.concat(buffers));
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// =========================================================================
// ADMIN SEPARATE STUDIO ACCOUNT MANAGEMENT (INSPECT / TEMP-BAN / PERM-BAN / APPEAL / NOTIFY / DELETE)
// =========================================================================
app.get('/api/admin/studio-accounts/:studioId/detail', requireAdmin, (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  const sa = (db.studioAccounts || []).find((x) => x.studioId === sid);
  if (!sa) return res.status(404).json({ ok: false, error: 'Studio Account not found' });
  res.json({
    ok: true,
    studioAccount: sanitizeStudioAccount(sa),
    ban: getActiveStudioBan(sid) || null,
    activeRooms: (db.liveRooms || []).filter((r) => r.ownerUserId === sid && (isRoomTrulyLive(r) || r.approvalStatus === 'pending')).map(sanitizeLiveRoom),
    highlights: (db.highlights || []).filter((h) => h.uploaderUserId === sid || h.ownerUserId === sid).slice(0, 20),
    appeals: (db.studioAppeals || []).filter((a) => a.studioId === sid).slice(0, 15),
    verifications: (db.verificationRequests || []).filter((v) => v.userId === sid && v.badgeType === 'studio').slice(0, 10),
  });
});

app.post('/api/admin/studio-accounts/:studioId/permissions', requireAdmin, (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  const sa = (db.studioAccounts || []).find((x) => x.studioId === sid);
  if (!sa) return res.status(404).json({ ok: false, error: 'Studio Account not found' });
  const b = req.body || {};
  sa.permissions = {
    canGoLive: b.canGoLive !== false,
    canUploadHighlights: b.canUploadHighlights !== false,
    canUseAi: b.canUseAi !== false,
    requireLiveApproval: Boolean(b.requireLiveApproval),
  };
  if (sa.permissions.canGoLive === false) {
    (db.liveRooms || []).filter((r) => r.ownerUserId === sid).forEach((r) => {
      const h = activeBroadcastHosts.get(r.id);
      if (h?.hostSocketId) io.to(h.hostSocketId).emit('studio:force-stop', { roomId: r.id, reason: 'Live လွှင့်ခွင့်ကို ယာယီပိတ်လိုက်ပါပြီ' });
      activeBroadcastHosts.delete(r.id);
      io.emit('live:room-ended', { roomId: r.id });
    });
    db.liveRooms = (db.liveRooms || []).filter((r) => r.ownerUserId !== sid);
    broadcastLiveRooms();
  }
  saveDB();
  io.emit(`studio:permissions-updated:${sid}`, sa.permissions);
  addLog('INFO', `Admin updated Studio permissions for ${sid}`);
  res.json({ ok: true, studioAccount: sanitizeStudioAccount(sa) });
});

app.post('/api/admin/studio-accounts/:studioId/edit', requireAdmin, async (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  const sa = (db.studioAccounts || []).find((x) => x.studioId === sid);
  if (!sa) return res.status(404).json({ ok: false, error: 'Studio Account not found' });
  const b = req.body || {};
  if (b.channelName && String(b.channelName).trim().length >= 2) sa.channelName = String(b.channelName).trim().slice(0, 60);
  if (b.handle !== undefined) sa.handle = String(b.handle).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || sa.handle;
  if (b.category !== undefined) sa.category = String(b.category).trim().slice(0, 48) || sa.category;
  if (b.phone !== undefined) sa.phone = String(b.phone).trim().slice(0, 32);
  if (b.studioBio !== undefined) sa.studioBio = String(b.studioBio).trim().slice(0, 260);
  if (b.newPassword && String(b.newPassword).length >= 6) sa.passwordHash = await bcrypt.hash(String(b.newPassword), 10);
  saveDB();
  pushToStudioInbox(sid, { title: 'Studio Account Updated', body: 'Your TIVO STUDIO account settings were updated.', type: 'system' });
  addLog('INFO', `Admin edited Studio account ${sid}`);
  res.json({ ok: true, studioAccount: sanitizeStudioAccount(sa) });
});

app.post('/api/admin/studio-accounts/:studioId/ban', requireAdmin, (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  const sa = (db.studioAccounts || []).find((x) => x.studioId === sid);
  if (!sa) return res.status(404).json({ ok: false, error: 'Studio Account not found' });
  const { hours, permanent, reason } = req.body || {};
  db.studioBans = (db.studioBans || []).filter((b) => b.studioId !== sid);
  const hrs = permanent ? null : Math.max(1, Number(hours) || 24);
  const ban = {
    studioId: sid,
    channelName: sa.channelName,
    permanent: Boolean(permanent),
    hours: hrs,
    expiresAt: permanent ? null : new Date(Date.now() + hrs * 3600000).toISOString(),
    reason: String(reason || 'Studio စည်းကမ်းချိုးဖောက်မှု').trim(),
    createdAt: new Date().toISOString(),
  };
  db.studioBans.unshift(ban);
  // Immediately force-stop any active broadcast by this Studio Creator!
  (db.liveRooms || []).filter((r) => r.ownerUserId === sid).forEach((r) => {
    const h = activeBroadcastHosts.get(r.id);
    if (h?.hostSocketId) io.to(h.hostSocketId).emit('studio:force-stop', { roomId: r.id, reason: `Studio Account Blocked: ${ban.reason}` });
    activeBroadcastHosts.delete(r.id);
    io.emit('live:room-ended', { roomId: r.id });
  });
  db.liveRooms = (db.liveRooms || []).filter((r) => r.ownerUserId !== sid);
  io.emit(`studio:account-banned:${sid}`, ban);
  pushToStudioInbox(sid, { title: permanent ? 'Studio Account Permanently Blocked' : `Studio Temp-Blocked (${hrs}h)`, body: ban.reason, type: 'security' });
  saveDB();
  broadcastLiveRooms();
  addLog('WARN', `Admin ${permanent ? 'perm-blocked' : `temp-blocked (${hrs}h)`} Studio ${sa.channelName} (${sid}): ${ban.reason}`);
  res.json({ ok: true, ban });
});

app.post('/api/admin/studio-accounts/:studioId/unban', requireAdmin, (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  db.studioBans = (db.studioBans || []).filter((b) => b.studioId !== sid);
  saveDB();
  io.emit(`studio:account-unbanned:${sid}`, { studioId: sid });
  pushToStudioInbox(sid, { title: 'Studio Account Unblocked', body: 'Your TIVO STUDIO creator account has been restored.', type: 'system' });
  res.json({ ok: true });
});

app.post('/api/admin/studio-accounts/:studioId/creator-mark', requireAdmin, (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  const sa = (db.studioAccounts || []).find((x) => x.studioId === sid);
  if (!sa) return res.status(404).json({ ok: false, error: 'Studio Account not found' });
  const grant = Boolean(req.body?.verified);
  const code = grant ? `TV-CRT-${crypto.randomBytes(3).toString('hex').toUpperCase()}` : '';
  sa.studioVerified = grant;
  sa.studioVerifiedCode = code;
  sa.studioVerifiedCategory = grant ? String(req.body?.category || sa.category || 'Official Creator').trim() : '';
  saveDB();
  broadcastLiveRooms();
  pushToStudioInbox(sid, { title: grant ? 'Studio Creator Mark Granted' : 'Studio Creator Mark Revoked', body: grant ? `Official Studio Creator Mark (${code}) is now active on ${sid}.` : 'Your Studio Creator Mark was revoked.', type: 'system' });
  res.json({ ok: true, studioAccount: sanitizeStudioAccount(sa) });
});

app.post('/api/admin/studio-accounts/:studioId/notify', requireAdmin, async (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  const title = String(req.body?.title || 'TIVO STUDIO Notice').trim();
  const body = String(req.body?.body || '').trim();
  if (!body) return res.status(400).json({ ok: false, error: 'စာသား ထည့်ပါ' });
  const translations = await buildNotificationTranslations(title, body);
  pushToStudioInbox(sid, { title, body, translations, type: 'admin' });
  res.json({ ok: true });
});

app.delete('/api/admin/studio-accounts/:studioId', requireAdmin, (req, res) => {
  const sid = String(req.params.studioId || '').trim();
  db.studioAccounts = (db.studioAccounts || []).filter((a) => a.studioId !== sid);
  db.studioSessions = (db.studioSessions || []).filter((s) => s.studioId !== sid);
  db.studioBans = (db.studioBans || []).filter((b) => b.studioId !== sid);
  db.studioAppeals = (db.studioAppeals || []).filter((a) => a.studioId !== sid);
  db.liveRooms = (db.liveRooms || []).filter((r) => r.ownerUserId !== sid);
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true });
});

app.post('/api/admin/studio-appeals/:id/resolve', requireAdmin, (req, res) => {
  const ap = (db.studioAppeals || []).find((a) => a.id === req.params.id);
  if (!ap) return res.status(404).json({ ok: false, error: 'Appeal not found' });
  const approve = req.body?.action === 'approve';
  ap.status = approve ? 'APPROVED' : 'REJECTED';
  ap.adminNote = String(req.body?.adminNote || (approve ? 'Approved & Unblocked' : 'Appeal Rejected')).trim();
  ap.resolvedAt = new Date().toISOString();
  if (approve) {
    db.studioBans = (db.studioBans || []).filter((b) => b.studioId !== ap.studioId);
    io.emit(`studio:account-unbanned:${ap.studioId}`, { studioId: ap.studioId });
  }
  pushToStudioInbox(ap.studioId, {
    title: approve ? 'Studio Appeal Approved' : 'Studio Appeal Rejected',
    body: ap.adminNote,
    type: 'system',
  });
  saveDB();
  res.json({ ok: true, appeal: ap });
});


function requireStudioActor(req, res, next) {
  // Strictly isolated Studio Creator auth: Dedicated Studio Account (ST-XXXXXX) OR Caster Invite Key.
  const cfg = getStudioConfig();
  const sa = getAuthStudioAccount(req);
  if (sa) {
    const sBan = getActiveStudioBan(sa.studioId);
    if (sBan) {
      return res.status(403).json({ ok: false, studioBanned: true, ban: sBan, error: sBan.permanent ? 'သင့် Studio အကောင့်ကို အမြဲတမ်းပိတ်ထားပါသည်' : 'သင့် Studio အကောင့်ကို ယာယီပိတ်ထားပါသည်' });
    }
    if (cfg.bannedStreamerIds.includes(sa.studioId)) {
      return res.status(403).json({ ok: false, error: 'သင့်အကောင့်၏ Live လွှင့်ခွင့်ကို ယာယီပိတ်ထားပါသည်' });
    }
    if (cfg.accessMode === 'closed') return res.status(403).json({ ok: false, error: 'TIVO Live Studio ကို ခဏထိန်းသိမ်းပိတ်ထားပါသည်' });
    if (cfg.accessMode === 'key_only') return res.status(403).json({ ok: false, error: 'လက်ရှိတွင် Official Caster Key ရှိသူများသာ လွှင့်နိုင်ပါသည်' });
    req.streamRole = 'creator';
    req.studioAccount = sa;
    req.streamerUser = sa;
    req.streamerUserId = sa.studioId;
    req.streamerLabel = sa.channelName || sa.studioId;
    req.streamerAvatar = sa.avatar || '/assets/images/studio-logo.png?v=450';
    return next();
  }
  const key = String(req.headers['x-streamer-key'] || req.body?.streamerKey || req.query?.key || '').trim().toUpperCase();
  if (key) {
    const sk = (db.streamerKeys || []).find((k) => k.active !== false && String(k.key || '').toUpperCase() === key);
    if (sk) {
      if (cfg.accessMode === 'closed') return res.status(403).json({ ok: false, error: 'TIVO Live Studio ကို ခဏထိန်းသိမ်းပိတ်ထားပါသည်' });
      req.streamRole = 'guest';
      req.streamerKeyObj = sk;
      req.streamerUserId = `KEY:${sk.id}`;
      req.streamerLabel = sk.channelName || sk.name || 'Official Caster';
      req.streamerAvatar = sk.avatar || '/assets/images/tivo-logo.png?v=450';
      return next();
    }
  }
  // Open / Approval Studio: ANY signed-in TIVO SHOP user can enter & stream!
  const authU = getAuthUser(req);
  if (authU) {
    if (authU.banned) return res.status(403).json({ ok: false, error: 'သင့်အကောင့်ကို ပိတ်ထားပါသည်' });
    if (cfg.bannedStreamerIds.includes(authU.userId)) {
      return res.status(403).json({ ok: false, error: 'သင့်အကောင့်၏ Live လွှင့်ခွင့်ကို ယာယီပိတ်ထားပါသည်' });
    }
    if (cfg.accessMode === 'closed') {
      return res.status(403).json({ ok: false, error: 'TIVO Live Studio ကို ခဏထိန်းသိမ်းပိတ်ထားပါသည်' });
    }
    if (cfg.accessMode === 'key_only') {
      return res.status(403).json({ ok: false, error: 'လက်ရှိတွင် Official Caster Key ရှိသူများသာ လွှင့်နိုင်ပါသည်' });
    }
    req.streamRole = 'creator';
    req.streamerUser = authU;
    req.streamerUserId = authU.userId;
    req.streamerLabel = authU.name || 'TIVO Member';
    req.streamerAvatar = authU.avatar || '/assets/images/tivo-logo.png?v=450';
    return next();
  }
  return res.status(401).json({ ok: false, error: 'Official Studio ဝင်ရန် အကောင့်ဝင်ပါ (သို့) Streamer Key ထည့်ပါ' });
}

function sanitizeLiveRoom(rm) {
  const safe = { ...rm };
  delete safe.userReactions;
  safe.followersCount = Array.isArray(db.channelFollowers?.[safe.channelKey || safe.id]) ? db.channelFollowers[safe.channelKey || safe.id].length : 0;
  safe.hostAlive = isExternalLinkRoom(rm) ? true : Boolean(activeBroadcastHosts.has(rm.id) && io.sockets.sockets.get(activeBroadcastHosts.get(rm.id)?.hostSocketId));
  return safe;
}

function broadcastLiveRooms() {
  const active = (db.liveRooms || []).filter(isRoomTrulyLive).map(sanitizeLiveRoom);
  io.emit('live:rooms-updated', { rooms: active, studioConfig: { accessMode: getStudioConfig().accessMode, allowUserHighlights: getStudioConfig().allowUserHighlights } });
}

app.get('/api/live/rooms', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  purgeDeadStudioRooms('rooms-get');
  const authU = getAuthUser(req);
  const uid = authU ? authU.userId : '';
  const cfg = getStudioConfig();
  const active = (db.liveRooms || []).filter(isRoomTrulyLive).map((r) => {
    const s = sanitizeLiveRoom(r);
    const ck = s.channelKey || 'tivo-official';
    s.isFollowing = Boolean(uid && Array.isArray(db.channelFollowers?.[ck]) && db.channelFollowers[ck].includes(uid));
    return s;
  });
  const officialFollowers = Array.isArray(db.channelFollowers?.['tivo-official']) ? db.channelFollowers['tivo-official'] : [];
  res.json({
    ok: true,
    rooms: active,
    studioConfig: {
      accessMode: cfg.accessMode,
      allowUserHighlights: cfg.allowUserHighlights,
      isBannedFromLive: Boolean(uid && cfg.bannedStreamerIds.includes(uid)),
    },
    officialFollowersCount: officialFollowers.length,
    isFollowingOfficial: Boolean(uid && officialFollowers.includes(uid)),
  });
});


// =========================================================================
// v45.0 LIVE GIFTS, SUPER STICKERS & HEART BURSTS (TIVO WALLET LINKED + TTS)
// =========================================================================
const LIVE_GIFT_CATALOG = [
  { id: 'heart_free', name: 'Heart Burst', label: 'အသဲစတစ်ကာ (Free)', priceMmk: 0, tier: 'free', color: '#FB7185' },
  { id: 'rose', name: 'Rose', label: 'နှင်းဆီပန်း (100 MMK)', priceMmk: 100, tier: 'basic', color: '#F43F5E' },
  { id: 'fire_heart', name: 'Fire Heart', label: 'မီးတောက်အသဲ (500 MMK)', priceMmk: 500, tier: 'silver', color: '#F97316' },
  { id: 'diamond_star', name: 'Diamond Star', label: 'စိန်ကြယ်စင် (2,000 MMK)', priceMmk: 2000, tier: 'gold', color: '#38BDF8' },
  { id: 'golden_crown', name: 'Golden Crown', label: 'ရွှေသရဖူ (5,000 MMK)', priceMmk: 5000, tier: 'epic', color: '#FACC15' },
  { id: 'dragon_trophy', name: 'Dragon Trophy', label: 'နဂါးဆုဖလား (10,000 MMK)', priceMmk: 10000, tier: 'legend', color: '#A855F7' },
];

app.get('/api/live/gifts/catalog', (req, res) => {
  res.json({ ok: true, gifts: LIVE_GIFT_CATALOG });
});

app.post('/api/live/gift', requireAuth, (req, res) => {
  const u = req.authUser;
  const b = req.body || {};
  const roomId = String(b.roomId || '').trim();
  const giftId = String(b.giftId || 'heart_free').trim();
  const message = String(b.message || '').trim().slice(0, 140);
  const gift = LIVE_GIFT_CATALOG.find((g) => g.id === giftId) || LIVE_GIFT_CATALOG[0];
  const rm = (db.liveRooms || []).find((r) => r.id === roomId);
  if (!rm) return res.status(404).json({ ok: false, error: 'Live ခန်း မတွေ့ပါ' });

  const cost = Number(gift.priceMmk || 0);
  if (cost > 0) {
    const bal = Number(u.walletBalanceMmk || 0);
    if (bal < cost) return res.status(400).json({ ok: false, error: `TIVO Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (လက်ကျန် ${bal.toLocaleString()} MMK)` });
    u.walletBalanceMmk = bal - cost;
    u.walletHistory = Array.isArray(u.walletHistory) ? u.walletHistory : [];
    u.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: cost, balanceAfter: u.walletBalanceMmk, note: `Live Gift: ${gift.name} -> ${rm.channelName || rm.title}`, createdAt: new Date().toISOString() });

    // Credit Creator (linked TIVO SHOP user OR studio account earnings)
    const stAcc = (db.studioAccounts || []).find((a) => a.studioId === rm.ownerUserId);
    if (stAcc) {
      stAcc.giftEarningsMmk = Number(stAcc.giftEarningsMmk || 0) + cost;
      const linkedU = stAcc.linkedTivoUserId ? (db.users || []).find((x) => x.userId === stAcc.linkedTivoUserId) : null;
      if (linkedU && linkedU.userId !== u.userId) {
        linkedU.walletBalanceMmk = Number(linkedU.walletBalanceMmk || 0) + cost;
        linkedU.walletHistory = Array.isArray(linkedU.walletHistory) ? linkedU.walletHistory : [];
        linkedU.walletHistory.unshift({ id: `wh-${Date.now()}-c`, type: 'CREDIT', amountMmk: cost, balanceAfter: linkedU.walletBalanceMmk, note: `Live Gift from ${u.name}: ${gift.name}`, createdAt: new Date().toISOString() });
      }
    }
  }

  const eventObj = {
    id: `gft-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    roomId,
    senderId: u.userId,
    senderName: u.name || 'Viewer',
    senderAvatar: u.avatar || '/assets/images/tivo-logo.png?v=450',
    giftId: gift.id,
    giftName: gift.name,
    giftLabel: gift.label,
    amountMmk: cost,
    tier: gift.tier,
    color: gift.color,
    message,
    createdAt: new Date().toISOString(),
  };
  rm.giftTotalMmk = Number(rm.giftTotalMmk || 0) + cost;
  saveDB();

  io.to(`room:${roomId}`).emit('live:room-gift', eventObj);
  io.emit(`studio:room-gift:${rm.ownerUserId}`, eventObj);
  res.json({ ok: true, gift: eventObj, walletBalanceMmk: Number(u.walletBalanceMmk || 0) });
});

app.post('/api/live/follow', requireAuth, (req, res) => {
  const channelKey = String(req.body?.channelKey || 'tivo-official').trim().slice(0, 64);
  const uid = req.authUser.userId;
  db.channelFollowers = db.channelFollowers || {};
  db.channelFollowers[channelKey] = Array.isArray(db.channelFollowers[channelKey]) ? db.channelFollowers[channelKey] : [];
  const idx = db.channelFollowers[channelKey].indexOf(uid);
  const following = idx < 0;
  if (following) db.channelFollowers[channelKey].push(uid);
  else db.channelFollowers[channelKey].splice(idx, 1);
  saveDB();
  const targetStAcc = (db.studioAccounts || []).find((a) => a.studioId === channelKey || a.handle === channelKey);
  if (targetStAcc) { targetStAcc.followersCount = db.channelFollowers[channelKey].length; saveDB(); io.emit(`studio:followers-updated:${targetStAcc.studioId}`, { count: targetStAcc.followersCount }); }
  io.emit('live:followers-updated', { channelKey, count: db.channelFollowers[channelKey].length });
  res.json({ ok: true, channelKey, following, count: db.channelFollowers[channelKey].length });
});

// Admin / Guest Key / Open Signed-In User: Create or Update a Live Room!
app.post('/api/studio/rooms', requireStudioActor, (req, res) => {
  const b = req.body || {};
  const cfg = getStudioConfig();
  db.liveRooms = Array.isArray(db.liveRooms) ? db.liveRooms : [];
  const existingId = String(b.id || '').trim();
  let rm = existingId ? db.liveRooms.find((x) => x.id === existingId) : null;
  if (rm && req.streamRole !== 'admin' && rm.ownerUserId && rm.ownerUserId !== req.streamerUserId) {
    return res.status(403).json({ ok: false, error: 'တခြားသူ၏ Live ကို ပြင်ခွင့်မရှိပါ' });
  }
  const isNew = !rm;
  const rawUrl = String(b.streamUrl || b.youtubeUrl || b.facebookUrl || b.tiktokUrl || rm?.streamUrl || '').trim();
  const hasExtUrl = Boolean(rawUrl && /^https?:\/\//i.test(rawUrl));

  // Enforce maxConcurrentLives for non-admin users
  if (isNew && req.streamRole !== 'admin') {
    const liveCnt = db.liveRooms.filter(isRoomTrulyLive).length;
    if (liveCnt >= Math.max(1, Number(cfg.maxConcurrentLives || 20))) {
      return res.status(429).json({ ok: false, error: `လက်ရှိ Live အရေအတွက် ပြည့်နေပါပြီ (Max ${cfg.maxConcurrentLives})` });
    }
  }

  const _taSaved = b.teamALogoBase64 ? saveBase64Image(b.teamALogoBase64, 'rm-ta') : null;
  const teamALogo = _taSaved ? `${_taSaved}?t=${Date.now()}` : (b.teamALogoUrl || rm?.teamA?.logo || '/assets/images/team-alpha.svg');
  const _tbSaved = b.teamBLogoBase64 ? saveBase64Image(b.teamBLogoBase64, 'rm-tb') : null;
  const teamBLogo = _tbSaved ? `${_tbSaved}?t=${Date.now()}` : (b.teamBLogoUrl || rm?.teamB?.logo || '/assets/images/team-omega.svg');
  const cleanTexts = Array.isArray(b.onScreenTexts)
    ? b.onScreenTexts.map((x, i) => ({ id: String(x?.id || `ot-${Date.now()}-${i}`), text: String(x?.text || '').trim(), position: String(x?.position || 'bottom_ticker'), color: String(x?.color || '#38BDF8'), active: x?.active !== false })).filter((x) => x.text).slice(0, 30)
    : (rm?.onScreenTexts || []);

  const detPlat = hasExtUrl
    ? (liveMonitor.detectPlatform ? liveMonitor.detectPlatform(rawUrl) : (rawUrl.includes('youtu') ? 'youtube' : rawUrl.includes('facebook') || rawUrl.includes('fb.watch') ? 'facebook' : rawUrl.includes('tiktok') ? 'tiktok' : 'link'))
    : 'webrtc';

  // CRITICAL: Studio WebRTC rooms start with isLive = false until studio:broadcast-start actually attaches a live video stream!
  // Only External URL rooms (YouTube/FB/TikTok) go immediately isLive: true!
  const needsApproval = req.streamRole === 'creator' && (cfg.accessMode === 'approval' || Boolean(req.studioAccount?.permissions?.requireLiveApproval));

  if (isNew) {
    rm = {
      id: `LIVE-${Date.now().toString().slice(-6)}`,
      kind: b.kind === 'regular' ? 'regular' : 'tournament',
      isLive: hasExtUrl ? (b.isLive !== false) : false,
      webrtcActive: false,
      approvalStatus: needsApproval ? 'pending' : 'approved',
      ownerRole: req.streamRole,
      ownerUserId: req.streamerUserId || 'ADMIN',
      ownerName: req.streamerLabel || 'TIVO SHOP Official',
      title: String(b.title || `${req.streamerLabel || 'TIVO'} Live`).trim(),
      description: String(b.description || '').trim(),
      game: String(b.game || 'Mobile Legends: Bang Bang').trim(),
      category: String(b.category || b.game || 'Gaming').trim(),
      aspectMode: b.aspectMode === 'portrait' ? 'portrait' : 'landscape',
      pinnedComment: null,
      channelKey: req.streamRole === 'admin' ? 'tivo-official' : `ch-${String(req.streamerUserId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '')}`,
      channelName: String(b.channelName || req.streamerLabel || 'TIVO SHOP Official').trim(),
      channelAvatar: req.streamerAvatar || '/assets/images/tivo-logo.png?v=450',
      isOfficial: req.streamRole === 'admin',
      isVerified: req.streamRole === 'admin' || Boolean(req.streamerUser?.verified || req.streamerUser?.userVerified || req.streamerUser?.studioVerified),
      isStudioVerified: req.streamRole === 'admin' || Boolean(req.streamerUser?.studioVerified),
      isUserVerified: Boolean(req.streamerUser?.userVerified),
      activePlatform: String(b.activePlatform || detPlat).trim(),
      streamUrl: rawUrl,
      youtubeUrl: String(b.youtubeUrl || (detPlat === 'youtube' ? rawUrl : '')).trim(),
      facebookUrl: String(b.facebookUrl || (detPlat === 'facebook' ? rawUrl : '')).trim(),
      tiktokUrl: String(b.tiktokUrl || (detPlat === 'tiktok' ? rawUrl : '')).trim(),
      autoEndEnabled: b.autoEndEnabled !== false,
      seriesLabel: String(b.seriesLabel || 'GROUP STAGE • BO3').trim(),
      casterName: String(b.casterName || req.streamerLabel || 'TIVO Caster').trim(),
      teamA: { name: String(b.teamAName || 'Team A').trim(), logo: teamALogo, score: Math.max(0, Number(b.teamAScore) || 0) },
      teamB: { name: String(b.teamBName || 'Team B').trim(), logo: teamBLogo, score: Math.max(0, Number(b.teamBScore) || 0) },
      onScreenTexts: cleanTexts,
      viewers: 1,
      likes: 0,
      reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 },
      userReactions: {},
      comments: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.liveRooms.unshift(rm);
  } else {
    if (b.kind) rm.kind = b.kind === 'regular' ? 'regular' : 'tournament';
    if (hasExtUrl && typeof b.isLive === 'boolean') rm.isLive = b.isLive;
    if (b.title !== undefined) rm.title = String(b.title).trim();
    if (b.description !== undefined) rm.description = String(b.description).trim();
    if (b.game !== undefined) rm.game = String(b.game).trim();
    if (b.category !== undefined) rm.category = String(b.category).trim();
    if (b.aspectMode === 'portrait' || b.aspectMode === 'landscape') rm.aspectMode = b.aspectMode;
    if (b.channelName !== undefined) rm.channelName = String(b.channelName).trim();
    if (b.streamUrl !== undefined) rm.streamUrl = String(b.streamUrl).trim();
    if (b.seriesLabel !== undefined) rm.seriesLabel = String(b.seriesLabel).trim();
    if (b.casterName !== undefined) rm.casterName = String(b.casterName).trim();
    if (b.teamAName !== undefined) rm.teamA.name = String(b.teamAName).trim();
    if (b.teamBName !== undefined) rm.teamB.name = String(b.teamBName).trim();
    if (b.teamAScore !== undefined) rm.teamA.score = Math.max(0, Number(b.teamAScore) || 0);
    if (b.teamBScore !== undefined) rm.teamB.score = Math.max(0, Number(b.teamBScore) || 0);
    if (b.teamALogoBase64 || b.teamALogoUrl) rm.teamA.logo = teamALogo;
    if (b.teamBLogoBase64 || b.teamBLogoUrl) rm.teamB.logo = teamBLogo;
    if (Array.isArray(b.onScreenTexts)) rm.onScreenTexts = cleanTexts;
    rm.updatedAt = new Date().toISOString();
  }

  saveDB();
  broadcastLiveRooms();
  if (isNew && hasExtUrl && rm.isLive) {
    pushToUserInbox(null, { title: `LIVE — ${rm.title}`, body: `${rm.channelName} • ${rm.game}`, url: `/live.html?room=${rm.id}#${rm.kind === 'regular' ? 'regular' : 'tournament'}`, type: 'live' });
    notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: rm.game, title: rm.title, matchTitle: rm.title }, url: `/live.html?room=${rm.id}#${rm.kind === 'regular' ? 'regular' : 'tournament'}` }).catch(() => {});
  }
  res.json({ ok: true, room: sanitizeLiveRoom(rm), needsApproval: rm.approvalStatus === 'pending' });
});

app.post('/api/studio/rooms/:id/score', requireStudioActor, (req, res) => {
  const rid = String(req.params.id || '').trim();
  const rm = (db.liveRooms || []).find((r) => r.id === rid);
  if (!rm) return res.status(404).json({ ok: false, error: 'Live Room မတွေ့ပါ' });
  if (req.streamRole !== 'admin' && rm.ownerUserId !== req.streamerUserId) return res.status(403).json({ ok: false, error: 'ခွင့်ပြုချက်မရှိပါ' });
  if (req.body?.teamAScore !== undefined) rm.teamA.score = Math.max(0, Number(req.body.teamAScore) || 0);
  if (req.body?.teamBScore !== undefined) rm.teamB.score = Math.max(0, Number(req.body.teamBScore) || 0);
  rm.updatedAt = new Date().toISOString();
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true, room: sanitizeLiveRoom(rm) });
});

// Instant Beacon Stop (called automatically if broadcaster closes tab or reloads!)
app.post('/api/studio/rooms/:id/stop-beacon', (req, res) => {
  const rid = String(req.params.id || '').trim();
  if (rid) {
    activeBroadcastHosts.delete(rid);
    activeRoomStreams.delete(rid);
    db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== rid);
    saveDB();
    broadcastLiveRooms();
    io.emit('live:room-ended', { roomId: rid });
  }
  res.json({ ok: true });
});

app.post('/api/studio/highlights', requireStudioActor, (req, res) => {
  const cfg = getStudioConfig();
  if (req.streamRole === 'creator' && (cfg.allowUserHighlights === false || req.studioAccount?.permissions?.canUploadHighlights === false)) {
    return res.status(403).json({ ok: false, error: 'Highlight တင်ခွင့်ကို ယာယီပိတ်ထားပါသည်' });
  }
  const { title, game = 'MLBB', summary = '', duration = '', videoBase64 = '', uploadedVideoUrl = '', videoUrl = '', thumbnailBase64 = '' } = req.body || {};
  if (!String(title || '').trim()) return res.status(400).json({ ok: false, error: 'Highlight ခေါင်းစဉ် ထည့်ပါ' });
  let finalVideo = String(uploadedVideoUrl || videoUrl || '').trim();
  if (!finalVideo && videoBase64) {
    const saved = saveBase64Media(videoBase64, 'studio-hl');
    if (saved?.url) finalVideo = saved.url;
  }
  if (!finalVideo) return res.status(400).json({ ok: false, error: 'ဗီဒီယိုဖိုင် မတွေ့ပါ' });
  const thumb = thumbnailBase64 ? (saveBase64Image(thumbnailBase64, 'hl-thumb') || '/assets/images/tivo-logo.png?v=450') : '/assets/images/tivo-logo.png?v=450';
  const item = {
    id: `hl-${Date.now()}`,
    type: 'highlight',
    game: String(game || 'MLBB').trim(),
    title: String(title).trim(),
    summary: String(summary || `${req.streamerLabel || 'TIVO SHOP'} Live Recording`).trim(),
    videoUrl: finalVideo,
    duration: String(duration || '').trim(),
    isUploadedFile: finalVideo.startsWith('/uploads/'),
    thumbnail: thumb,
    views: 0,
    likes: 0,
    likedBy: [],
    createdAt: new Date().toISOString(),
  };
  db.highlights = Array.isArray(db.highlights) ? db.highlights : [];
  db.highlights.unshift(item);
  saveDB();
  io.emit('highlights:updated', item);
  notifyUsersPush({ eventType: 'highlight_published', prefKey: 'live', ctx: { title: item.title, game: item.game }, url: '/live.html#highlights' }).catch(() => {});
  res.json({ ok: true, highlight: item });
});

app.delete('/api/studio/rooms/:id', requireStudioActor, (req, res) => {
  const rid = String(req.params.id || '').trim();
  const rm = (db.liveRooms || []).find((r) => r.id === rid);
  if (rm && req.streamRole !== 'admin' && rm.ownerUserId && rm.ownerUserId !== req.streamerUserId) {
    return res.status(403).json({ ok: false, error: 'ခွင့်ပြုချက်မရှိပါ' });
  }
  const hostInfo = activeBroadcastHosts.get(rid);
  if (hostInfo && hostInfo.hostSocketId) {
    io.to(hostInfo.hostSocketId).emit('studio:force-stop', { roomId: rid, reason: req.streamRole === 'admin' ? 'Admin မှ ဤ Live ကို ပိတ်သိမ်းလိုက်ပါပြီ' : 'Live ရပ်တန့်လိုက်ပါပြီ' });
  }
  const st = activeRoomStreams.get(rid);
  if (st) { try { st.fileStream?.end(); } catch (_) {} activeRoomStreams.delete(rid); }
  activeBroadcastHosts.delete(rid);
  db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== rid);
  saveDB();
  broadcastLiveRooms();
  io.emit('live:room-ended', { roomId: rid });
  res.json({ ok: true });
});

// =========================================================================
// ADMIN STUDIO GOVERNANCE ENDPOINTS (FULL CONTROL OVER OFFICIAL STUDIO)
// =========================================================================

// Dedicated Admin-Only Live Room Endpoints (strictly separated from Creator /api/studio/*)
app.post('/api/admin/live/rooms', requireAdmin, (req, res) => {
  const b = req.body || {};
  db.liveRooms = Array.isArray(db.liveRooms) ? db.liveRooms : [];
  const rawUrl = String(b.streamUrl || b.youtubeUrl || b.facebookUrl || b.tiktokUrl || '').trim();
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    return res.status(400).json({ ok: false, error: 'တရားဝင် YouTube / Facebook / TikTok Live URL (https://...) ထည့်ပါ' });
  }
  const detPlat = liveMonitor.detectPlatform ? liveMonitor.detectPlatform(rawUrl) : (rawUrl.includes('youtu') ? 'youtube' : (rawUrl.includes('facebook') || rawUrl.includes('fb.watch')) ? 'facebook' : rawUrl.includes('tiktok') ? 'tiktok' : 'link');
  const rm = {
    id: `LIVE-${Date.now().toString().slice(-6)}`,
    kind: b.kind === 'tournament' ? 'tournament' : 'regular',
    isLive: true, webrtcActive: false, approvalStatus: 'approved',
    ownerRole: 'admin', ownerUserId: 'ADMIN', ownerName: 'TIVO SHOP Official',
    title: String(b.title || 'TIVO SHOP Official Live').trim(),
    description: String(b.description || '').trim(),
    game: String(b.game || 'Mobile Legends: Bang Bang').trim(),
    category: String(b.category || b.game || 'Gaming').trim(),
    aspectMode: 'landscape', pinnedComment: null,
    channelKey: 'tivo-official', channelName: 'TIVO SHOP Official',
    channelAvatar: '/assets/images/tivo-logo.png?v=450',
    isOfficial: true, isVerified: true, activePlatform: detPlat,
    streamUrl: rawUrl,
    youtubeUrl: detPlat === 'youtube' ? rawUrl : '',
    facebookUrl: detPlat === 'facebook' ? rawUrl : '',
    tiktokUrl: detPlat === 'tiktok' ? rawUrl : '',
    autoEndEnabled: b.autoEndEnabled !== false,
    seriesLabel: String(b.seriesLabel || 'OFFICIAL MATCH • BO3').trim(),
    casterName: 'TIVO SHOP Official',
    teamA: { name: String(b.teamAName || 'TEAM ALPHA').trim(), logo: '/assets/images/team-alpha.svg', score: Math.max(0, Number(b.teamAScore) || 0) },
    teamB: { name: String(b.teamBName || 'TEAM OMEGA').trim(), logo: '/assets/images/team-omega.svg', score: Math.max(0, Number(b.teamBScore) || 0) },
    onScreenTexts: [], viewers: 1, likes: 0,
    reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 },
    userReactions: {}, comments: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.liveRooms.unshift(rm); saveDB(); broadcastLiveRooms();
  const destUrl = rm.kind === 'tournament' ? `/arena.html?room=${rm.id}` : `/live.html?room=${rm.id}`;
  pushToUserInbox(null, { title: `LIVE — ${rm.title}`, body: `TIVO SHOP Official • ${rm.game}`, url: destUrl, type: 'live' });
  notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: rm.game, title: rm.title, matchTitle: rm.title }, url: destUrl }).catch(() => {});
  res.json({ ok: true, room: sanitizeLiveRoom(rm) });
});

app.post('/api/admin/live/rooms/:id/score', requireAdmin, (req, res) => {
  const rid = String(req.params.id || '').trim();
  const rm = (db.liveRooms || []).find((r) => r.id === rid);
  if (!rm) return res.status(404).json({ ok: false, error: 'Live Room မတွေ့ပါ' });
  if (req.body?.teamAScore !== undefined) rm.teamA.score = Math.max(0, Number(req.body.teamAScore) || 0);
  if (req.body?.teamBScore !== undefined) rm.teamB.score = Math.max(0, Number(req.body.teamBScore) || 0);
  rm.updatedAt = new Date().toISOString(); saveDB(); broadcastLiveRooms();
  res.json({ ok: true, room: sanitizeLiveRoom(rm) });
});

app.delete('/api/admin/live/rooms/:id', requireAdmin, (req, res) => {
  const rid = String(req.params.id || '').trim();
  const hostInfo = activeBroadcastHosts.get(rid);
  if (hostInfo?.hostSocketId) io.to(hostInfo.hostSocketId).emit('studio:force-stop', { roomId: rid, reason: 'Official Review Team မှ ဤ Live ကို ပိတ်သိမ်းလိုက်ပါပြီ' });
  const st = activeRoomStreams.get(rid);
  if (st) { try { st.fileStream?.end(); } catch (_) {} activeRoomStreams.delete(rid); }
  activeBroadcastHosts.delete(rid);
  db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== rid);
  saveDB(); broadcastLiveRooms(); io.emit('live:room-ended', { roomId: rid });
  res.json({ ok: true });
});

app.post('/api/admin/studio-config', requireAdmin, (req, res) => {
  const b = req.body || {};
  const cfg = getStudioConfig();
  if (['open', 'approval', 'key_only', 'closed'].includes(b.accessMode)) cfg.accessMode = b.accessMode;
  if (typeof b.allowUserHighlights === 'boolean') cfg.allowUserHighlights = b.allowUserHighlights;
  if (b.maxConcurrentLives !== undefined) cfg.maxConcurrentLives = Math.max(1, Math.min(100, Number(b.maxConcurrentLives) || 20));
  db.studioConfig = cfg;
  saveDB();
  broadcastLiveRooms();
  io.emit('studio:config-updated', cfg);
  addLog('INFO', `Admin updated Studio Policy: mode=${cfg.accessMode}, max=${cfg.maxConcurrentLives}`);
  res.json({ ok: true, studioConfig: cfg });
});

app.post('/api/admin/live/approve/:id', requireAdmin, (req, res) => {
  const rid = String(req.params.id || '').trim();
  const action = req.body?.action === 'reject' ? 'reject' : 'approve';
  const rm = (db.liveRooms || []).find((r) => r.id === rid);
  if (!rm) return res.status(404).json({ ok: false, error: 'Live Room မတွေ့ပါ' });
  const hostInfo = activeBroadcastHosts.get(rid);
  if (action === 'reject') {
    if (hostInfo?.hostSocketId) io.to(hostInfo.hostSocketId).emit('studio:force-stop', { roomId: rid, reason: 'သင့် Live လွှင့်ခွင့်တောင်းဆိုမှုကို ငြင်းပယ်လိုက်ပါသည်' });
    activeBroadcastHosts.delete(rid);
    db.liveRooms = db.liveRooms.filter((r) => r.id !== rid);
    saveDB();
    broadcastLiveRooms();
    return res.json({ ok: true });
  }
  rm.approvalStatus = 'approved';
  if (hostInfo && hostInfo.hostSocketId && io.sockets.sockets.get(hostInfo.hostSocketId)) {
    rm.isLive = true;
    rm.webrtcActive = true;
    io.to(hostInfo.hostSocketId).emit('studio:approved', { roomId: rid });
  }
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true, room: sanitizeLiveRoom(rm) });
});

app.post('/api/admin/live/ban-streamer', requireAdmin, (req, res) => {
  const uid = String(req.body?.userId || '').trim();
  const ban = req.body?.ban !== false;
  if (!uid || uid === 'ADMIN') return res.status(400).json({ ok: false, error: 'အသုံးပြုသူ ID မမှန်ကန်ပါ' });
  const cfg = getStudioConfig();
  if (ban) {
    if (!cfg.bannedStreamerIds.includes(uid)) cfg.bannedStreamerIds.push(uid);
    // Also immediately kill any active live room owned by this user!
    (db.liveRooms || []).filter((r) => r.ownerUserId === uid).forEach((r) => {
      const h = activeBroadcastHosts.get(r.id);
      if (h?.hostSocketId) io.to(h.hostSocketId).emit('studio:force-stop', { roomId: r.id, reason: 'သင့် Live လွှင့်ခွင့်ကို ပိတ်သိမ်းလိုက်ပါပြီ' });
      activeBroadcastHosts.delete(r.id);
      io.emit('live:room-ended', { roomId: r.id });
    });
    db.liveRooms = (db.liveRooms || []).filter((r) => r.ownerUserId !== uid);
  } else {
    cfg.bannedStreamerIds = cfg.bannedStreamerIds.filter((x) => x !== uid);
  }
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true, studioConfig: cfg });
});

// One-Click Purge ALL Stopped / Ghost / Legacy Lives (including stale regularLive & liveMatch!)
app.post('/api/admin/live/purge-stale', requireAdmin, (req, res) => {
  const killAll = Boolean(req.body?.killAll);
  if (killAll) {
    activeBroadcastHosts.forEach((h, rid) => {
      if (h?.hostSocketId) io.to(h.hostSocketId).emit('studio:force-stop', { roomId: rid, reason: 'Live အားလုံးကို ပိတ်သိမ်းလိုက်ပါပြီ' });
      io.emit('live:room-ended', { roomId: rid });
    });
    activeBroadcastHosts.clear();
    db.liveRooms = [];
  }
  purgeDeadStudioRooms(killAll ? 'admin-kill-all' : 'admin-purge-stale', true);
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true, remaining: (db.liveRooms || []).filter(isRoomTrulyLive).length });
});

// Admin Guest / Co-Host Streamer Keys Manager
app.get('/api/admin/streamer-keys', requireAdmin, (req, res) => {
  res.json({ ok: true, keys: db.streamerKeys || [] });
});

app.post('/api/admin/streamer-keys', requireAdmin, (req, res) => {
  const name = String(req.body?.name || 'Guest Caster').trim();
  const channelName = String(req.body?.channelName || name).trim();
  const key = 'LIVE-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const item = { id: `sk-${Date.now()}`, name, channelName, key, active: true, createdAt: new Date().toISOString() };
  db.streamerKeys = Array.isArray(db.streamerKeys) ? db.streamerKeys : [];
  db.streamerKeys.unshift(item);
  saveDB();
  res.json({ ok: true, streamerKey: item });
});

app.delete('/api/admin/streamer-keys/:id', requireAdmin, (req, res) => {
  db.streamerKeys = (db.streamerKeys || []).filter((k) => k.id !== req.params.id);
  saveDB();
  res.json({ ok: true });
});

app.get('/api/studio/auth-check', requireStudioActor, (req, res) => {
  purgeDeadStudioRooms('studio-auth-check');
  const cfg = getStudioConfig();
  res.json({
    ok: true,
    role: req.streamRole,
    userId: req.streamerUserId,
    channelName: req.streamerLabel,
    verified: Boolean(req.streamerUser?.studioVerified),
    studioVerified: Boolean(req.streamerUser?.studioVerified),
    userVerified: Boolean(req.streamerUser?.userVerified),
    avatar: req.streamerAvatar || '/assets/images/tivo-logo.png?v=450',
    studioAccount: req.studioAccount ? sanitizeStudioAccount(req.studioAccount) : null,
    profile: req.studioAccount ? sanitizeStudioAccount(req.studioAccount) : (req.streamerUser ? sanitizeUser(req.streamerUser) : { userId: req.streamerUserId, name: req.streamerLabel, email: '', phone: '', studioBio: '', avatar: req.streamerAvatar, verified: req.streamRole === 'admin', completedLives: 0, lang: 'my' }),
    followersCount: Array.isArray(db.channelFollowers?.[req.streamRole === 'admin' ? 'tivo-official' : `ch-${String(req.streamerUserId || '').replace(/[^a-zA-Z0-9_-]/g, '')}`]) ? db.channelFollowers[req.streamRole === 'admin' ? 'tivo-official' : `ch-${String(req.streamerUserId || '').replace(/[^a-zA-Z0-9_-]/g, '')}`].length : 0,
    studioConfig: { accessMode: cfg.accessMode, allowUserHighlights: cfg.allowUserHighlights },
    rooms: (db.liveRooms || []).filter(isRoomTrulyLive).map(sanitizeLiveRoom),
  });
});


// =========================================================================
// v33.0 DISTINCT 18+ KYC VERIFICATION (USER BLUE MARK vs STUDIO CREATOR MARK)
// =========================================================================
function computeAgeYears(dobStr) {
  const m = String(dobStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return -1;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < 1920 || y > 2025 || mo < 1 || mo > 12 || d < 1 || d > 31) return -1;
  const now = new Date();
  let age = now.getFullYear() - y;
  const cm = now.getMonth() + 1;
  const cd = now.getDate();
  if (cm < mo || (cm === mo && cd < d)) age -= 1;
  return age;
}

function getUserBlueMarkEligibility(u, badgeType = 'user') {
  const track = badgeType === 'studio' ? 'studio' : 'user';
  const chKey = `ch-${String(u.userId || '').replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const followers = Array.isArray(db.channelFollowers?.[chKey]) ? db.channelFollowers[chKey].length : 0;
  const completedLives = Number(u.liveStats?.completedLives || 0);
  const hasRealName = String(u.name || '').trim().length >= 3;
  const hasCustomAvatar = Boolean(u.avatar && (u.avatar.startsWith('/uploads/') || u.avatar.startsWith('http')));
  const hasPhone = String(u.phone || '').replace(/\D/g, '').length >= 7;
  const hasActivity = track === 'studio' ? (completedLives >= 1 || followers >= 10) : true;

  const isTrackVerified = track === 'studio'
    ? Boolean(u.studioVerified)
    : Boolean(u.userVerified || (u.verified && !u.studioVerified));

  const allReqs = (db.verificationRequests || []).filter((r) => r.userId === u.userId && (r.badgeType || 'user') === track);
  const pendingReq = allReqs.find((r) => r.status === 'pending') || null;
  const latestRejected = allReqs.find((r) => r.status === 'rejected') || null;
  let cooldownDaysLeft = 0;
  if (latestRejected && latestRejected.reviewedAt) {
    const diffDays = (Date.now() - new Date(latestRejected.reviewedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays < 14) cooldownDaysLeft = Math.ceil(14 - diffDays);
  }
  return {
    badgeType: track,
    verified: isTrackVerified,
    userVerified: Boolean(u.userVerified || (u.verified && !u.studioVerified)),
    studioVerified: Boolean(u.studioVerified),
    verifiedCode: track === 'studio' ? (u.studioVerifiedCode || '') : (u.userVerifiedCode || ''),
    verifiedCategory: track === 'studio' ? (u.studioVerifiedCategory || 'Official Creator') : 'Verified Member',
    verifiedAt: track === 'studio' ? (u.studioVerifiedAt || '') : (u.userVerifiedAt || ''),
    followers,
    completedLives,
    checks: { hasRealName, hasCustomAvatar, hasPhone, hasActivity, requiresAge18: true, requires3ProofPhotos: true },
    canApply: !isTrackVerified && !pendingReq && cooldownDaysLeft === 0,
    cooldownDaysLeft,
    pendingRequest: pendingReq ? { id: pendingReq.id, badgeType: track, status: pendingReq.status, fullName: pendingReq.fullName, channelName: pendingReq.channelName, category: pendingReq.category, createdAt: pendingReq.createdAt } : null,
    lastRejectionReason: latestRejected?.adminNote || '',
  };
}

app.get('/api/verification/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const bt = req.query?.type === 'studio' ? 'studio' : 'user';
  const sa = getAuthStudioAccount(req);
  const u = sa ? { userId: sa.studioId, name: sa.channelName, avatar: sa.avatar, phone: sa.phone, studioVerified: sa.studioVerified, studioVerifiedCode: sa.studioVerifiedCode, studioVerifiedCategory: sa.studioVerifiedCategory, liveStats: { completedLives: sa.completedLives || 0 } } : getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  res.json({ ok: true, ...getUserBlueMarkEligibility(u, bt) });
});

app.post('/api/verification/apply', (req, res) => {
  const sa = getAuthStudioAccount(req);
  const u = sa ? { userId: sa.studioId, name: sa.channelName, email: sa.email, avatar: sa.avatar, phone: sa.phone, studioVerified: sa.studioVerified, liveStats: { completedLives: sa.completedLives || 0 } } : getAuthUser(req);
  if (!u) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  const b = req.body || {};
  const badgeType = b.badgeType === 'studio' ? 'studio' : 'user';
  const elig = getUserBlueMarkEligibility(u, badgeType);
  if (elig.verified) return res.status(400).json({ ok: false, error: badgeType === 'studio' ? 'သင့်အကောင့်သည် Studio Creator Mark ရရှိပြီးဖြစ်ပါသည်' : 'သင့်အကောင့်သည် User Blue Mark ရရှိပြီးဖြစ်ပါသည်' });
  if (elig.pendingRequest) return res.status(400).json({ ok: false, error: 'သင့်လျှောက်လွှာကို စိစစ်နေဆဲဖြစ်ပါသည်' });
  if (elig.cooldownDaysLeft > 0) return res.status(429).json({ ok: false, error: `နောက်ထပ် ${elig.cooldownDaysLeft} ရက်ပြည့်မှ ပြန်လည်လျှောက်ထားနိုင်ပါမည်` });
  // Step-by-step 18+ KYC application open directly without follower/phone/avatar pre-blockers!

  // STRICT 18+ AGE CHECK
  const dob = String(b.dob || '').trim();
  const age = computeAgeYears(dob);
  if (age < 0) return res.status(400).json({ ok: false, error: 'မွေးသက္ကရာဇ် (Date of Birth) မှန်ကန်စွာ ရွေးချယ်ဖြည့်သွင်းပါ' });
  if (age < 18) return res.status(400).json({ ok: false, error: `အသက် ၁၈ နှစ်ပြည့်ပြီးသူများသာ တရားဝင် Blue Mark လျှောက်ထားနိုင်ပါသည် (လက်ရှိအသက်: ${age} နှစ်)` });

  const fullName = String(b.fullName || '').trim();
  const idType = String(b.idType || 'NRC').trim();
  const idNumber = String(b.idNumber || '').trim();
  const region = String(b.region || '').trim();
  const phone = String(b.phone || u.phone || '').trim();
  const channelName = String(b.channelName || fullName).trim();
  const category = String(b.category || (badgeType === 'studio' ? 'Gaming Creator' : 'Verified Member')).trim();
  const socialUrl = String(b.socialUrl || '').trim();
  const externalFollowers = String(b.externalFollowers || '').trim();
  const reason = String(b.reason || '').trim();

  if (fullName.length < 3) return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင်အတိုင်း တရားဝင်အမည်အရင်း အပြည့်အစုံ ဖြည့်ပါ' });
  if (idNumber.length < 5) return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင် (သို့) Passport နံပါတ် မှန်ကန်စွာ ထည့်သွင်းပါ' });
  if (!b.agreeDeclaration) return res.status(400).json({ ok: false, error: 'အချက်အလက်များ မှန်ကန်ကြောင်း ဝန်ခံချက်ကို အမှန်ခြစ်ပေးပါ' });
  if (reason.length < 12) return res.status(400).json({ ok: false, error: 'လျှောက်ထားလိုသည့် အကြောင်းအရာကို အနည်းဆုံး စာလုံး ၁၂ လုံး ရေးသားဖော်ပြပါ' });

  if (badgeType === 'studio' && channelName.length < 2) {
    return res.status(400).json({ ok: false, error: 'Studio Channel အမည် ဖြည့်ပါ' });
  }

  // 3 MANDATORY KYC PROOF PHOTOS (+ Channel Ownership Screenshot for Studio Creator Mark!)
  const idFrontUrl = b.idFrontBase64 ? saveBase64Image(b.idFrontBase64, 'kyc-front') : (b.idDocBase64 ? saveBase64Image(b.idDocBase64, 'kyc-front') : '');
  const idBackUrl = b.idBackBase64 ? saveBase64Image(b.idBackBase64, 'kyc-back') : '';
  const selfieUrl = b.selfieWithIdBase64 ? saveBase64Image(b.selfieWithIdBase64, 'kyc-selfie') : '';
  const channelProofUrl = b.channelProofBase64 ? saveBase64Image(b.channelProofBase64, 'kyc-ch') : '';

  // Smooth & Accessible Verification: Only 1 clear official ID/Proof photo is mandatory; extra photos are optional!
  if (!idFrontUrl) return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင် / Passport အထောက်အထား ဓာတ်ပုံ ၁ ပုံ တင်ပေးပါ' });

  db.verificationRequests = Array.isArray(db.verificationRequests) ? db.verificationRequests : [];
  const item = {
    id: `${badgeType === 'studio' ? 'VRS' : 'VRU'}-${Date.now().toString().slice(-6)}`,
    badgeType,
    userId: u.userId,
    userName: u.name,
    userEmail: u.email,
    userAvatar: u.avatar || '/assets/images/tivo-logo.png?v=450',
    fullName,
    dob,
    age,
    idType,
    idNumber,
    region,
    phone,
    channelName,
    category,
    socialUrl,
    externalFollowers,
    reason,
    idDocUrl: idFrontUrl,
    idFrontUrl,
    idBackUrl,
    selfieUrl,
    channelProofUrl,
    platformFollowers: elig.followers,
    completedLives: elig.completedLives,
    status: 'pending',
    adminNote: '',
    verificationCode: '',
    createdAt: new Date().toISOString(),
    reviewedAt: '',
  };
  db.verificationRequests.unshift(item);
  saveDB();
  addLog('INFO', `KYC ${badgeType.toUpperCase()} Blue Mark application submitted by ${u.userId} (Age ${age}, ${fullName})`);
  io.emit('admin:studio-changed', { type: 'kyc', userId: u.userId });
  res.json({ ok: true, request: item });
});

app.get('/api/admin/verifications', requireAdmin, (req, res) => {
  res.json({ ok: true, requests: db.verificationRequests || [] });
});

app.post('/api/admin/verifications/:id/review', requireAdmin, async (req, res) => {
  const vr = (db.verificationRequests || []).find((x) => x.id === req.params.id);
  if (!vr) return res.status(404).json({ ok: false, error: 'လျှောက်လွှာ မတွေ့ပါ' });
  const approve = req.body?.action === 'approve';
  const note = String(req.body?.adminNote || '').trim();
  const track = vr.badgeType === 'studio' ? 'studio' : 'user';
  vr.status = approve ? 'approved' : 'rejected';
  vr.adminNote = note || (approve ? (track === 'studio' ? 'Official Studio Creator Verified' : 'Official User Blue Mark Verified') : 'အထောက်အထား မပြည့်စုံသေးပါ');
  vr.reviewedAt = new Date().toISOString();

  const saTgt = (db.studioAccounts || []).find((x) => x.studioId === vr.userId);
  if (saTgt && track === 'studio') {
    if (approve) {
      const code = `TV-CRT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      vr.verificationCode = code;
      saTgt.studioVerified = true;
      saTgt.studioVerifiedCode = code;
      saTgt.studioVerifiedCategory = vr.category || 'Official Creator';
    }
    pushToStudioInbox(saTgt.studioId, {
      title: approve ? 'Studio Creator Mark Approved' : 'Studio Creator Mark Rejected',
      body: approve ? `Official Studio Creator Mark (${vr.verificationCode}) is now active on ${saTgt.studioId}.` : `Reason: ${vr.adminNote}`,
      url: '/studio.html', type: 'system',
    });
  }
  const u = (db.users || []).find((x) => x.userId === vr.userId);
  if (u) {
    if (approve) {
      const code = `${track === 'studio' ? 'TV-CRT' : 'TV-USR'}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      vr.verificationCode = code;
      if (track === 'studio') {
        u.studioVerified = true;
        u.studioVerifiedCode = code;
        u.studioVerifiedCategory = vr.category || 'Official Creator';
        u.studioVerifiedAt = new Date().toISOString();
      } else {
        u.userVerified = true;
        u.userVerifiedCode = code;
        u.userVerifiedAt = new Date().toISOString();
      }
      u.verified = true;
    }
    const badgeLabel = track === 'studio' ? 'Studio Creator Mark' : 'User Blue Mark';
    pushToUserInbox(u.userId, {
      title: approve ? `${badgeLabel} အတည်ပြုပြီးပါပြီ` : `${badgeLabel} လျှောက်လွှာ ပယ်ချခံရပါသည်`,
      body: approve
        ? `ဂုဏ်ယူပါတယ် ${vr.fullName || vr.channelName} — သင့်အကောင့်တွင် တရားဝင် ${badgeLabel} (${vr.verificationCode}) ရရှိသွားပါပြီ။`
        : `အကြောင်းရင်း: ${vr.adminNote} (၁၄ ရက်အကြာ ပြန်လည်လျှောက်ထားနိုင်ပါသည်)`,
      url: track === 'studio' ? '/studio.html' : '/profile.html',
      type: 'system',
    });
  }
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true, request: vr });
});

app.post('/api/admin/users/:userId/blue-mark', requireAdmin, (req, res) => {
  const u = (db.users || []).find((x) => x.userId === req.params.userId);
  if (!u) return res.status(404).json({ ok: false, error: 'User မတွေ့ပါ' });
  const grant = Boolean(req.body?.verified);
  const track = req.body?.badgeType === 'studio' ? 'studio' : 'user';
  const code = grant ? `${track === 'studio' ? 'TV-CRT' : 'TV-USR'}-${crypto.randomBytes(3).toString('hex').toUpperCase()}` : '';
  if (track === 'studio') {
    u.studioVerified = grant;
    u.studioVerifiedCode = code;
    u.studioVerifiedCategory = grant ? String(req.body?.category || u.studioVerifiedCategory || 'Official Creator').trim() : '';
    u.studioVerifiedAt = grant ? new Date().toISOString() : '';
  } else {
    u.userVerified = grant;
    u.userVerifiedCode = code;
    u.userVerifiedAt = grant ? new Date().toISOString() : '';
  }
  u.verified = Boolean(u.userVerified || u.studioVerified);
  const lbl = track === 'studio' ? 'Studio Creator Mark' : 'User Blue Mark';
  pushToUserInbox(u.userId, {
    title: grant ? `${lbl} ရရှိပါပြီ` : `${lbl} ရုပ်သိမ်းခံရပါသည်`,
    body: grant ? `တရားဝင် ${lbl} (${code}) ပေးအပ်လိုက်ပါသည်။` : `${lbl} ကို ရုပ်သိမ်းလိုက်ပါသည်။`,
    url: track === 'studio' ? '/studio.html' : '/profile.html',
    type: 'system',
  });
  saveDB();
  broadcastLiveRooms();
  res.json({ ok: true, userVerified: Boolean(u.userVerified), studioVerified: Boolean(u.studioVerified) });
});

// =========================================================================
// v33.0 OFFICIAL VIDEO & BANNER ADVERTISEMENT ENGINE (ADMIN CONTROLLED)
// =========================================================================
function getAdConfig() {
  const raw = db.adConfig || {};
  const mode = raw.userPickedMode && ['both', 'fullscreen', 'inline'].includes(raw.displayMode) ? raw.displayMode : 'fullscreen';
  return { enabled: true, showInStore: true, showInStudio: true, showInLive: false, showInArena: true, autoPlayMuted: true, adsPerSequence: 2, dailyLimit: 2, ...raw, displayMode: mode, showInLive: false };
}
function getPromoAdsList() {
  if (!Array.isArray(db.promoAds) || !db.promoAds.length) {
    db.promoAds = JSON.parse(JSON.stringify(DEFAULT_DB.promoAds));
  }
  db.promoAds.forEach((a) => {
    if (a && a.id === 'ad-official-tivo-v33') {
      if (!a.fileUrl) {
        a.badge = 'SPONSORED';
        a.title = 'Official Platform Spotlight';
        a.subtitle = 'Official Digital Store & Live Broadcast Experience';
        a.appIconUrl = '/assets/images/studio-logo.png?v=450';
        a.ctaLabel = 'Open Website';
        a.ctaUrl = '/studio.html';
        a.fileUrl = '/api/studio-apk';
        a.fileName = 'TIVO-STUDIO.apk';
        a.fileLabel = 'Download App (APK)';
        a.showPlayStoreEndCard = true;
      }
      if (a.skipSeconds === undefined) a.skipSeconds = 5;
      if (!a.appCategory) a.appCategory = 'Games';
      if (!a.appDeveloper) a.appDeveloper = 'TIVO Official';
      if (!a.promoHeadline) a.promoHeadline = 'TIVO STUDIO တရားဝင် HD Live လွှင့်စက်ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ';
      if (!a.placement || a.placement === 'all') a.placement = 'both';
    }
  });
  return db.promoAds;
}

app.get('/api/ads', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const cfg = getAdConfig();
  const placement = String(req.query?.placement || 'store').toLowerCase();
  // STRICT: NEVER show advertisements on Live Viewer or Arena screens! Only Store and/or Live Studio Home.
  if (placement === 'live') {
    return res.json({ ok: true, adConfig: { ...cfg, showInLive: false, showInArena: false }, ads: [] });
  }
  const allowed = cfg.enabled !== false && (
    (placement === 'studio' && cfg.showInStudio !== false) ||
    (placement !== 'studio' && cfg.showInStore !== false)
  );
  const ads = allowed
    ? getPromoAdsList().filter((a) => {
        if (!a || a.active === false) return false;
        const pl = String(a.placement || 'both').toLowerCase();
        if (pl === 'both' || pl === 'all') return true;
        return pl === placement;
      })
    : [];
  res.json({ ok: true, adConfig: { ...cfg, showInLive: false, showInArena: false }, ads });
});


app.get('/api/admin/country-policy', requireAdmin, (req, res) => {
  res.json({ ok: true, countryPolicy: getCountryPolicy() });
});

app.post('/api/admin/country-policy', requireAdmin, (req, res) => {
  const b = req.body || {};
  const pol = getCountryPolicy();
  if (typeof b.enabled === 'boolean') pol.enabled = b.enabled;
  if (['both', 'user', 'studio'].includes(b.scope)) pol.scope = b.scope;
  if (b.blockMessage !== undefined) pol.blockMessage = String(b.blockMessage).trim().slice(0, 260) || 'TIVO Service is currently unavailable in your country/region.';
  if (Array.isArray(b.bannedCountries)) {
    pol.bannedCountries = [...new Set(b.bannedCountries.map((c) => String(c || '').trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)))];
  }
  if (b.addCountry) {
    const cc = String(b.addCountry).trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cc) && !pol.bannedCountries.includes(cc)) pol.bannedCountries.push(cc);
  }
  if (b.removeCountry) {
    const cc = String(b.removeCountry).trim().toUpperCase();
    pol.bannedCountries = pol.bannedCountries.filter((x) => x !== cc);
  }
  db.countryPolicy = pol;
  saveDB();
  addLog('INFO', `Admin updated Country Access Policy: banned=[${pol.bannedCountries.join(',')}] scope=${pol.scope}`);
  res.json({ ok: true, countryPolicy: pol });
});

app.post('/api/admin/ads/config', requireAdmin, (req, res) => {
  const b = req.body || {};
  const cfg = getAdConfig();
  if (typeof b.enabled === 'boolean') cfg.enabled = b.enabled;
  if (typeof b.showInStore === 'boolean') cfg.showInStore = b.showInStore;
  if (typeof b.showInLive === 'boolean') cfg.showInLive = b.showInLive;
  if (typeof b.showInArena === 'boolean') cfg.showInArena = b.showInArena;
  if (typeof b.autoPlayMuted === 'boolean') cfg.autoPlayMuted = b.autoPlayMuted;
  db.adConfig = cfg;
  saveDB();
  io.emit('ads:updated', { adConfig: cfg, ads: getPromoAdsList().filter((a) => a.active !== false) });
  res.json({ ok: true, adConfig: cfg });
});


// Dedicated Downloadable Ad File Upload & Serving (APK, PDF, ZIP, Media)
const AD_FILES_DIR = path.join(UPLOAD_DIR, 'ad-files');
fs.mkdirSync(AD_FILES_DIR, { recursive: true });

app.post('/api/admin/upload-ad-file', requireAdmin, (req, res) => {
  const { fileBase64 = '', fileName = 'file.bin' } = req.body || {};
  const m = String(fileBase64 || '').match(/^data:([^;]+);base64,(.+)$/i);
  if (!m) return res.status(400).json({ ok: false, error: 'ဖိုင် format မမှန်ကန်ပါ' });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 48 * 1024 * 1024) return res.status(400).json({ ok: false, error: 'ဖိုင်အရွယ်အစား 48MB ထက်မကြီးရပါ' });
  const cleanOrig = path.basename(String(fileName || 'file.bin')).replace(/[^a-zA-Z0-9._-]/g, '_');
  const savedName = `adfile-${Date.now()}-${cleanOrig}`;
  fs.writeFileSync(path.join(AD_FILES_DIR, savedName), buf);
  res.json({ ok: true, fileUrl: `/ad-files/${savedName}`, fileName: cleanOrig, sizeMb: (buf.length / (1024 * 1024)).toFixed(2) });
});

app.get('/ad-files/:filename', (req, res) => {
  const fname = path.basename(String(req.params.filename || ''));
  const fp = path.join(AD_FILES_DIR, fname);
  if (!fs.existsSync(fp)) return res.status(404).send('File not found');
  res.setHeader('Content-Disposition', `attachment; filename="${fname.replace(/^adfile-\d+-/, '')}"`);
  res.sendFile(fp);
});

app.post('/api/admin/ads', requireAdmin, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) return res.status(400).json({ ok: false, error: 'ကြော်ငြာ ခေါင်းစဉ် ထည့်ပါ' });
  const mediaType = b.mediaType === 'image' ? 'image' : 'video';
  let mediaUrl = String(b.mediaUrl || '').trim();
  if (!mediaUrl && b.videoBase64) {
    const sv = saveBase64Media(b.videoBase64, 'ad-vid');
    if (sv?.url) mediaUrl = sv.url;
  }
  if (!mediaUrl && b.imageBase64) {
    const si = saveBase64Image(b.imageBase64, 'ad-img');
    if (si) mediaUrl = si;
  }
  if (!mediaUrl) mediaUrl = mediaType === 'video' ? '/assets/videos/tivo-official-ad.mp4' : '/assets/images/og-banner.png?v=450';
  const posterUrl = b.posterBase64 ? (saveBase64Image(b.posterBase64, 'ad-poster') || '/assets/images/og-banner.png?v=450') : (String(b.posterUrl || '/assets/images/og-banner.png?v=450').trim());

  const appIconUrl = b.appIconBase64 ? (saveBase64Image(b.appIconBase64, 'ad-ico') || '/assets/images/icon-192.png?v=450') : String(b.appIconUrl || '/assets/images/icon-192.png?v=450').trim();
  const item = {
    id: `ad-${Date.now().toString().slice(-6)}`,
    mediaType,
    mediaUrl,
    posterUrl,
    appIconUrl,
    badge: String(b.badge || 'SPONSORED').trim().slice(0, 28),
    title: title.slice(0, 120),
    subtitle: String(b.subtitle || '').trim().slice(0, 220),
    ctaLabel: String(b.ctaLabel || '').trim().slice(0, 40),
    ctaUrl: String(b.ctaUrl || '').trim(),
    fileUrl: String(b.fileUrl || '').trim(),
    fileName: String(b.fileName || '').trim().slice(0, 80),
    fileLabel: String(b.fileLabel || 'Download File').trim().slice(0, 40),
    showPlayStoreEndCard: b.showPlayStoreEndCard !== false,
    skipSeconds: Math.max(0, Math.min(15, Number(b.skipSeconds ?? 5))),
    fileSizeLabel: String(b.fileSizeLabel || '').trim().slice(0, 24),
    appRating: String(b.appRating || '4.9').trim().slice(0, 8),
    appCategory: String(b.appCategory || 'Games').trim().slice(0, 32),
    appDeveloper: String(b.appDeveloper || 'TIVO Official').trim().slice(0, 48),
    promoHeadline: String(b.promoHeadline || b.subtitle || '').trim().slice(0, 140),
    placement: ['store', 'studio', 'both'].includes(b.placement) ? b.placement : 'both',
    active: b.active !== false,
    createdAt: new Date().toISOString(),
  };
  db.promoAds = getPromoAdsList();
  db.promoAds.unshift(item);
  saveDB();
  io.emit('ads:updated', { adConfig: getAdConfig(), ads: db.promoAds.filter((a) => a.active !== false) });
  res.json({ ok: true, ad: item });
});

app.put('/api/admin/ads/:id', requireAdmin, (req, res) => {
  const ad = getPromoAdsList().find((a) => a.id === req.params.id);
  if (!ad) return res.status(404).json({ ok: false, error: 'ကြော်ငြာ မတွေ့ပါ' });
  const b = req.body || {};
  if (typeof b.active === 'boolean') ad.active = b.active;
  if (b.title !== undefined) ad.title = String(b.title).trim().slice(0, 120);
  if (b.subtitle !== undefined) ad.subtitle = String(b.subtitle).trim().slice(0, 220);
  if (b.placement && ['all', 'store', 'live', 'arena'].includes(b.placement)) ad.placement = b.placement;
  saveDB();
  io.emit('ads:updated', { adConfig: getAdConfig(), ads: getPromoAdsList().filter((a) => a.active !== false) });
  res.json({ ok: true, ad });
});

app.delete('/api/admin/ads/:id', requireAdmin, (req, res) => {
  db.promoAds = getPromoAdsList().filter((a) => a.id !== req.params.id);
  saveDB();
  io.emit('ads:updated', { adConfig: getAdConfig(), ads: db.promoAds.filter((a) => a.active !== false) });
  res.json({ ok: true });
});

// Admin Live Monitor: Send Live Warning Directly to Broadcaster's Studio Screen!
app.post('/api/admin/live/warn/:id', requireAdmin, (req, res) => {
  const rid = String(req.params.id || '').trim();
  const msg = String(req.body?.message || 'Admin သတိပေးချက် — Live စည်းကမ်းချက်များကို လိုက်နာပါ').trim();
  const h = activeBroadcastHosts.get(rid);
  if (h && h.hostSocketId) {
    io.to(h.hostSocketId).emit('studio:admin-warning', { roomId: rid, message: msg });
  }
  res.json({ ok: true });
});

app.get('/studio', (req, res) => res.sendFile(path.join(__dirname, 'public', 'studio.html')));

app.post('/api/live/report', requireAuth, (req, res) => {
  const rpt = { id: `RPT-${Date.now().toString().slice(-6)}`, ...req.body, reporterId: req.authUser.userId, reporterName: req.authUser.name, status: 'OPEN', createdAt: new Date().toISOString() };
  db.reports.unshift(rpt); saveDB(); io.emit('admin:new-report', rpt); res.json({ ok: true });
});
app.get('/api/highlights', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const g = String(req.query.game || 'all').trim().toLowerCase();
  let items = (db.highlights || []).slice();
  if (g !== 'all') items = items.filter((h) => String(h.game || '').toLowerCase().includes(g));
  if (q) items = items.filter((h) => String(h.title || '').toLowerCase().includes(q) || String(h.summary || '').toLowerCase().includes(q) || String(h.game || '').toLowerCase().includes(q));
  res.json({ ok: true, items: items.slice(0, 60) });
});
app.post('/api/highlights/:id/view', (req, res) => {
  const h = (db.highlights || []).find((x) => x.id === req.params.id);
  if (h) { h.views = Number(h.views || 0) + 1; saveDB(); return res.json({ ok: true, views: h.views }); }
  res.json({ ok: false });
});
app.post('/api/highlights/:id/like', requireAuth, (req, res) => {
  const h = (db.highlights || []).find((x) => x.id === req.params.id);
  if (!h) return res.status(404).json({ ok: false });
  h.likedBy = Array.isArray(h.likedBy) ? h.likedBy : [];
  const idx = h.likedBy.indexOf(req.authUser.userId);
  let liked = false;
  if (idx >= 0) h.likedBy.splice(idx, 1); else { h.likedBy.push(req.authUser.userId); liked = true; }
  h.likes = h.likedBy.length; saveDB();
  res.json({ ok: true, liked, likes: h.likes });
});

app.get('/api/support/thread', requireAuth, (req, res) => {
  const u = req.authUser;
  let thread = db.supportThreads.find((t) => t.userId === u.userId);
  if (!thread) {
    thread = { id: `THR-${u.userId}`, userId: u.userId, userName: u.name, aiEnabled: true, escalated: false, unreadByAdmin: 0, messages: [{ id: `m-w-${Date.now()}`, sender: 'ai', senderName: 'TIVO AI Assistant', text: 'မင်္ဂလာပါ! TIVO SHOP ဝန်ဆောင်မှုစင်တာမှ ကြိုဆိုပါတယ်။', createdAt: new Date().toISOString() }], updatedAt: new Date().toISOString() };
    db.supportThreads.unshift(thread); saveDB();
  }
  res.json({ ok: true, thread });
});
app.post('/api/support/message', requireAuth, async (req, res) => {
  const u = req.authUser;
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  const imageBase64 = String(req.body?.imageBase64 || '').trim();
  const imageUrl = imageBase64 ? (saveBase64Image(imageBase64, 'sup-img') || '') : '';
  if (!text && !imageUrl) return res.status(400).json({ ok: false, error: 'စာသား သို့မဟုတ် ပုံ ထည့်ပါ။' });
  let thread = db.supportThreads.find((t) => t.userId === u.userId);
  if (!thread) { thread = { id: `THR-${u.userId}`, userId: u.userId, userName: u.name, aiEnabled: true, escalated: false, unreadByAdmin: 0, messages: [], updatedAt: new Date().toISOString() }; db.supportThreads.unshift(thread); }
  thread.messages.push({ id: `m-u-${Date.now()}`, sender: 'user', senderName: u.name, text, imageUrl, createdAt: new Date().toISOString() });
  thread.unreadByAdmin = (thread.unreadByAdmin || 0) + 1; thread.updatedAt = new Date().toISOString();
  if (/(admin|လူ|မရောက်|ပျောက်|ပြေစာ|slip|refund|မဝင်)/i.test(text)) { thread.escalated = true; notifyAdminsPush({ title: `Support: ${u.name}`, body: text.slice(0, 120), url: '/admin.html' }); }
  if (thread.aiEnabled && db.aiConfig?.enabled !== false && db.aiConfig?.supportAutoReply !== false) {
    const aiResp = await generateSupportReply({ userText: text || 'ဤပုံကို ကြည့်ပြီး ကူညီပေးပါ။', imageBase64, history: thread.messages, userName: u.name, lang: u.lang || 'my', dbSummary: { games: db.games.map((g) => g.shortName).join(', '), exchangeRates: db.exchangeRates, tournaments: (db.tournaments || []).filter((t) => t.active !== false), socialLinks: db.socialLinks, customKnowledge: db.aiConfig?.customKnowledge || '' } }, getEnvRuntime());
    thread.messages.push({ id: `m-ai-${Date.now() + 1}`, sender: 'ai', senderName: 'TIVO AI Assistant', text: aiResp.text, createdAt: new Date().toISOString() });
  }
  saveDB(); io.emit(`support:thread:${thread.id}`, { thread }); io.emit('admin:support-update', thread);
  res.json({ ok: true, thread });
});

// ADMIN ROUTES
app.post('/api/admin/login', (req, res) => {
  if (String(req.body?.pin) === String(ADMIN_PIN)) return res.json({ ok: true, remotePairToken: db.remotePairToken });
  res.status(401).json({ ok: false, error: 'Admin PIN မမှန်ကန်ပါ။' });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const env = getEnvRuntime();
  const v = loadManifest().version || 160;
  computeReactionSummary(db.regularLive);
  computeReactionSummary(db.liveMatch);
  const localApk = getLocalApkMeta();
  const localStudioApk = getLocalStudioApkMeta();
  const activeRoomsList = (db.liveRooms || []).filter((r) => isRoomTrulyLive(r) || r.approvalStatus === 'pending').map(sanitizeLiveRoom);

  res.json({
    ok: true,
    version: APP_VERSION,
    storageMode: dbStore.getStorageMode(),
    remotePairToken: db.remotePairToken,
    apkMeta: {
      exists: Boolean(localApk.exists),
      sizeMb: localApk.sizeMb || '',
      updatedAt: localApk.updatedAt || '',
      studioExists: Boolean(localStudioApk.exists),
      studioSizeMb: localStudioApk.sizeMb || '',
    },
    runtime: {
      groqConfigured: Boolean(env.groqApiKey),
      groqModel: env.groqModel,
      googleConfigured: Boolean(env.googleClientId),
      stripeConfigured: Boolean(env.stripeSecretKey),
      supplierMode: env.supplierMode,
      supplierProvider: env.supplierProvider,
      supplierConfigured: env.supplierMode === 'live_api' && Boolean(env.supplierApiKey),
      postgresActive: dbStore.getStorageMode() === 'postgresql+local',
    },
    stats: {
      users: (db.users || []).length,
      studioAccounts: (db.studioAccounts || []).length,
      activeLives: activeRoomsList.filter((r) => r.isLive && r.approvalStatus !== 'pending').length,
      pendingDeposits: (db.deposits || []).filter((d) => d.status === 'PENDING_VERIFICATION').length,
      pendingOrders: (db.orders || []).filter((o) => o.status === 'PENDING_VERIFICATION').length,
      openSuspicious: (db.suspiciousQueue || []).filter((s) => s.status === 'OPEN').length,
      openWagers: (db.wagers || []).filter((w) => w.status === 'OPEN' || w.status === 'MATCHED').length,
      openWagerRequests: (db.wagerRequests || []).filter((r) => r.status === 'PENDING').length,
      activeTournaments: (db.tournaments || []).filter((t) => t.active).length,
      liveViewers: Math.max(1, liveViewerSockets.size),
    },
    // ALL ADMIN CONTROL & GOVERNANCE PAYLOADS (VERIFIED 100% COMPLETE!)
    appUpdate: db.appUpdate || DEFAULT_DB.appUpdate,
    studioUpdate: db.studioUpdate || DEFAULT_DB.studioUpdate,
    appConfig: db.appConfig || {},
    aiConfig: db.aiConfig || { enabled: true, visionEnabled: true, orderLookup: true, voiceEnabled: true, customKnowledge: '' },
    aiIntelligence: { ...getAiIntelState(), maturity: getAiMaturityLevel(getAiIntelState().totalChats) },
    paymentConfig: db.paymentConfig || { allBanksEnabled: true },
    studioConfig: getStudioConfig(),
    countryPolicy: getCountryPolicy(),
    promoAds: getPromoAdsList(),
    adConfig: getAdConfig(),
    liveRooms: activeRoomsList,
    streamerKeys: db.streamerKeys || [],
    verificationRequests: db.verificationRequests || [],
    studioAccounts: (db.studioAccounts || []).map((a) => ({ ...sanitizeStudioAccount(a), linkedTivoUserId: a.linkedTivoUserId || '', isCurrentlyLive: activeRoomsList.some((r) => r.ownerUserId === a.studioId && r.isLive), ban: getActiveStudioBan(a.studioId) || null })),
    studioBans: db.studioBans || [],
    studioAppeals: db.studioAppeals || [],

    // STORE, ORDERS, USERS, ARENA & SUPPORT PAYLOADS
    popularPresets: POPULAR_GAME_PRESETS,
    wagerModes: WAGER_MODES_BY_GAME,
    suspiciousQueue: (db.suspiciousQueue || []).slice(0, 80),
    deposits: (db.deposits || []).slice(0, 80),
    orders: (db.orders || []).slice(0, 80),
    users: (db.users || []).map(sanitizeUser).slice(0, 150),
    games: db.games || [],
    gameEvents: db.gameEvents || [],
    banks: db.banks || [],
    exchangeRates: db.exchangeRates,
    socialLinks: db.socialLinks,
    regularLive: db.regularLive,
    regularComments: (db.regularComments || []).slice(-100),
    liveMatch: db.liveMatch,
    comments: (db.comments || []).slice(-100),
    tournaments: db.tournaments || [],
    registrations: (db.registrations || []).slice(0, 100),
    seasonConfig: db.seasonConfig || DEFAULT_DB.seasonConfig,
    officialAssets: Object.fromEntries(Object.entries(getFreshManifest().items || {}).filter(([, val]) => val?.urlPath).map(([k, val]) => [k, `${val.urlPath}?v=${v}`])),
    featuredWagers: (db.wagers || []).filter((w) => w.status !== 'CANCELLED').slice(0, 8).map((w) => ({
      ...w,
      heroA: w.heroA ? { ...w.heroA, image: withAssetVersion(w.heroA.image, v) } : w.heroA,
      heroB: w.heroB ? { ...w.heroB, image: withAssetVersion(w.heroB.image, v) } : w.heroB,
    })),
    wagerStats: {
      totalOpen: (db.wagers || []).filter((w) => w.status === 'OPEN').length,
      officialCount: (db.wagers || []).filter((w) => w.isOfficial && w.status !== 'CANCELLED').length,
      communityCount: (db.wagers || []).filter((w) => !w.isOfficial && w.status !== 'CANCELLED').length,
    },
    wagerRequests: (db.wagerRequests || []).slice(0, 60),
    wagers: (db.wagers || []).slice(0, 100),
    highlights: (db.highlights || []).slice(0, 60),
    supportThreads: (db.supportThreads || []).slice(0, 60),
    allSlips: [
      ...(db.deposits || []).map((d) => ({
        kind: 'deposit', id: d.id, userId: d.userId, userName: d.userName, title: `TIVO Card ငွေဖြည့် (${d.paidDisplay})`,
        bankName: d.bankName, txnId: d.txnId, senderName: d.senderName, amountMmk: d.amountMmk, paidDisplay: d.paidDisplay,
        slipUrl: d.slipUrl, status: d.status, statusNote: d.statusNote, fraudFlags: d.fraudFlags || [], matchedRecord: d.matchedRecord || null,
        colorCode: d.status === 'APPROVED' ? 'green' : (d.status === 'FLAGGED_SUSPICIOUS' || d.status === 'REJECTED') ? 'red' : 'yellow',
        createdAt: d.createdAt,
      })),
      ...(db.orders || []).map((o) => ({
        kind: 'order', id: o.id, userId: o.userId, userName: o.userName, title: `${o.gameName} • ${o.packageTitle} (ID: ${o.gameId}${o.serverId ? '/' + o.serverId : ''})`,
        bankName: o.bankName, txnId: o.txnId, senderName: o.senderName, amountMmk: o.priceMmk, paidDisplay: o.paidDisplay,
        slipUrl: o.slipUrl, status: o.status, statusNote: o.statusNote, fraudFlags: o.fraudFlags || [], matchedRecord: o.matchedRecord || null,
        colorCode: o.status === 'DELIVERED' ? 'green' : (o.status === 'FLAGGED_SUSPICIOUS' || o.status === 'REJECTED') ? 'red' : 'yellow',
        createdAt: o.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 150),
    reports: (db.reports || []).slice(0, 60),
    bans: db.bans || [],
    appeals: (db.appeals || []).slice(0, 80),
    systemLogs: (db.systemLogs || []).slice(0, 80),
  });
});

app.get('/api/admin/users/:userId/detail', requireAdmin, (req, res) => {
  const u = (db.users || []).find((x) => x.userId === req.params.userId);
  if (!u) return res.status(404).json({ ok: false, error: 'User not found' });
  const uid = u.userId;
  res.json({
    ok: true,
    user: sanitizeUser(u),
    ban: getActiveBan(uid) || null,
    orders: (db.orders || []).filter((o) => o.userId === uid).slice(0, 40),
    deposits: (db.deposits || []).filter((d) => d.userId === uid).slice(0, 40),
    wagers: (db.wagers || []).filter((w) => w.creatorUserId === uid || (w.challengers || []).some((c) => c.userId === uid)).slice(0, 25),
    registrations: (db.registrations || []).filter((r) => r.userId === uid).slice(0, 20),
    supportThread: (db.supportThreads || []).find((t) => t.userId === uid) || null,
  });
});

app.delete('/api/admin/users/:userId', requireAdmin, (req, res) => {
  const uid = req.params.userId;
  const before = (db.users || []).length;
  db.users = (db.users || []).filter((u) => u.userId !== uid);
  db.sessions = (db.sessions || []).filter((s) => s.userId !== uid);
  db.bans = (db.bans || []).filter((b) => b.userId !== uid);
  if (db.users.length < before) { addLog('WARN', `Admin deleted user ${uid}`); saveDB(); }
  res.json({ ok: true });
});

app.delete('/api/admin/orders/:id', requireAdmin, (req, res) => {
  db.orders = (db.orders || []).filter((o) => o.id !== req.params.id);
  db.suspiciousQueue = (db.suspiciousQueue || []).filter((s) => s.refId !== req.params.id);
  saveDB(); res.json({ ok: true });
});

app.delete('/api/admin/deposits/:id', requireAdmin, (req, res) => {
  db.deposits = (db.deposits || []).filter((d) => d.id !== req.params.id);
  db.suspiciousQueue = (db.suspiciousQueue || []).filter((s) => s.refId !== req.params.id);
  saveDB(); res.json({ ok: true });
});

app.get('/api/admin/backup', requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="tivo-backup-v12-${Date.now()}.json"`);
  res.send(JSON.stringify(db, null, 2));
});
app.post('/api/admin/restore', requireAdmin, (req, res) => {
  if (!req.body?.backupData || typeof req.body.backupData !== 'object') return res.status(400).json({ ok: false, error: 'Invalid backup JSON' });
  dbStore.backupBeforeMigration(db, 'pre-restore');
  db = dbStore.migrateDB(req.body.backupData, DEFAULT_DB);
  saveDB();
  res.json({ ok: true, users: db.users.length, orders: db.orders.length, deposits: db.deposits.length });
});

app.post('/api/admin/suspicious/:id/resolve', requireAdmin, async (req, res) => {
  const sus = (db.suspiciousQueue || []).find((s) => s.id === req.params.id);
  if (!sus) return res.status(404).json({ ok: false });
  const { action, reason = '' } = req.body || {};
  if (action === 'approve') {
    sus.status = 'APPROVED_BY_ADMIN'; sus.resolvedAt = new Date().toISOString();
    if (sus.kind === 'deposit') {
      const dep = (db.deposits || []).find((d) => d.id === sus.refId);
      const user = (db.users || []).find((u) => u.userId === sus.userId);
      if (dep && user && dep.status !== 'APPROVED') {
        user.walletBalanceMmk = Number(user.walletBalanceMmk || 0) + Number(dep.amountMmk || 0);
        user.walletHistory = user.walletHistory || [];
        user.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk: dep.amountMmk, balanceAfter: user.walletBalanceMmk, note: `Admin Approved (${dep.id})`, createdAt: new Date().toISOString() });
        dep.status = 'APPROVED'; dep.statusNote = `Admin ကိုယ်တိုင်စစ်ဆေးအတည်ပြုပြီး (${dep.amountMmk.toLocaleString()} MMK)`;
        io.emit('wallet:updated', { userId: user.userId, balanceMmk: user.walletBalanceMmk });
        pushToUserInbox(user.userId, { title: `ငွေဖြည့်အောင်မြင် (${dep.id})`, body: `Wallet ထဲ ${dep.amountMmk.toLocaleString()} MMK ဝင်ရောက်ပြီး`, url: '/', type: 'wallet' });
        notifyUsersPush({ eventType: 'deposit_approved', prefKey: 'orders', targetUserId: user.userId, ctx: { id: dep.id, amount: dep.amountMmk, balance: user.walletBalanceMmk }, url: '/' });
      }
    } else if (sus.kind === 'order') {
      const ord = (db.orders || []).find((o) => o.id === sus.refId);
      if (ord && ord.status !== 'DELIVERED') {
        const dlv = await deliverTopUpOrder(ord, getEnvRuntime()).catch(() => ({ supplierRef: `MAN-${Date.now().toString().slice(-6)}` }));
        ord.status = 'DELIVERED'; ord.supplierRef = dlv.supplierRef; ord.statusNote = `Admin စစ်ဆေးအတည်ပြုပြီး (${dlv.supplierRef})`;
        pushToUserInbox(ord.userId, { title: `အော်ဒါ ${ord.id} အောင်မြင်`, body: `${ord.gameName} ${ord.packageTitle} ပို့ဆောင်ပြီး`, url: '/', type: 'order' });
        notifyUsersPush({ eventType: 'order_delivered', prefKey: 'orders', targetUserId: ord.userId, ctx: { orderId: ord.id, gameName: ord.gameName, packageTitle: ord.packageTitle, gameId: ord.gameId }, url: '/' });
      }
    }
  } else {
    sus.status = action === 'ban' ? 'REJECTED_AND_BANNED' : 'REJECTED'; sus.resolvedAt = new Date().toISOString();
    const rej = reason || 'မသင်္ကာဖွယ်/ထပ်နေသော ပြေစာဖြစ်၍ Admin မှ ပယ်ချလိုက်ပါသည်။';
    if (sus.kind === 'deposit') {
      const dep = (db.deposits || []).find((d) => d.id === sus.refId);
      if (dep) { dep.status = 'REJECTED'; dep.statusNote = rej; pushToUserInbox(dep.userId, { title: `ငွေဖြည့်မအောင်မြင် (${dep.id})`, body: rej, url: '/', type: 'wallet' }); notifyUsersPush({ eventType: 'deposit_rejected', prefKey: 'orders', targetUserId: dep.userId, ctx: { id: dep.id, reason: rej }, url: '/' }); }
    } else {
      const ord = (db.orders || []).find((o) => o.id === sus.refId);
      if (ord) { ord.status = 'REJECTED'; ord.statusNote = rej; pushToUserInbox(ord.userId, { title: `အော်ဒါပယ်ချ (${ord.id})`, body: rej, url: '/', type: 'order' }); notifyUsersPush({ eventType: 'order_rejected', prefKey: 'orders', targetUserId: ord.userId, ctx: { orderId: ord.id, reason: rej }, url: '/' }); }
    }
    if (action === 'ban' && sus.userId) {
      db.bans = (db.bans || []).filter((b) => b.userId !== sus.userId);
      db.bans.unshift({ userId: sus.userId, userName: sus.userName, permanent: true, reason: rej, createdAt: new Date().toISOString() });
    }
  }
  saveDB(); res.json({ ok: true, item: sus });
});

app.post('/api/admin/users/:userId/wallet-adjust', requireAdmin, (req, res) => {
  const user = (db.users || []).find((u) => u.userId === req.params.userId);
  if (!user) return res.status(404).json({ ok: false, error: 'User not found' });
  const type = String(req.body?.type || 'CREDIT').toUpperCase() === 'DEBIT' ? 'DEBIT' : 'CREDIT';
  const amount = Math.round(Number(req.body?.amountMmk) || 0);
  const note = String(req.body?.note || (type === 'CREDIT' ? 'Admin မှ ငွေထည့်ပေးခြင်း' : 'Admin မှ ငွေနှုတ်ယူခြင်း')).trim();
  if (amount <= 0) return res.status(400).json({ ok: false, error: 'ပမာဏ မှန်ကန်စွာ ထည့်ပါ။' });
  const prev = Number(user.walletBalanceMmk || 0);
  if (type === 'DEBIT' && prev < amount) return res.status(400).json({ ok: false, error: 'လက်ကျန်ငွေထက် ပိုနှုတ်၍မရပါ။' });
  user.walletBalanceMmk = type === 'CREDIT' ? prev + amount : prev - amount;
  user.walletHistory = user.walletHistory || [];
  user.walletHistory.unshift({ id: `wh-adm-${Date.now()}`, type, amountMmk: amount, balanceAfter: user.walletBalanceMmk, note: `[Admin] ${note}`, createdAt: new Date().toISOString() });
  addLog('INFO', `Admin Wallet ${type}: ${user.name} ${type === 'CREDIT' ? '+' : '-'}${amount.toLocaleString()} MMK`);
  saveDB();
  io.emit('wallet:updated', { userId: user.userId, balanceMmk: user.walletBalanceMmk });
  pushToUserInbox(user.userId, { title: type === 'CREDIT' ? 'Admin မှ ငွေထည့်ပေးလိုက်ပါပြီ' : 'Admin မှ ငွေနှုတ်ယူထားပါသည်', body: `${type === 'CREDIT' ? '+' : '-'}${amount.toLocaleString()} MMK • ${note}`, url: '/', type: 'wallet' });
  notifyUsersPush({ eventType: 'wallet_adjusted', prefKey: 'orders', targetUserId: user.userId, ctx: { type, amount, note, balance: user.walletBalanceMmk }, url: '/' });
  res.json({ ok: true, user: sanitizeUser(user) });
});

app.post('/api/admin/deposits/:id/approve', requireAdmin, (req, res) => {
  const dep = (db.deposits || []).find((d) => d.id === req.params.id);
  if (!dep) return res.status(404).json({ ok: false });
  if (dep.status === 'APPROVED') return res.json({ ok: true, deposit: dep });
  const user = db.users.find((u) => u.userId === dep.userId);
  if (!user) return res.status(404).json({ ok: false });
  user.walletBalanceMmk = Number(user.walletBalanceMmk || 0) + Number(dep.amountMmk || 0);
  user.walletHistory = user.walletHistory || [];
  user.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk: dep.amountMmk, balanceAfter: user.walletBalanceMmk, note: `Wallet ငွေဖြည့် (${dep.bankName} • ${dep.id})`, createdAt: new Date().toISOString() });
  dep.status = 'APPROVED'; dep.statusNote = `အတည်ပြုပြီး — ${dep.amountMmk.toLocaleString()} MMK ဝင်ရောက်ပြီး`;
  saveDB();
  io.emit('wallet:updated', { userId: user.userId, balanceMmk: user.walletBalanceMmk });
  pushToUserInbox(user.userId, { title: `ငွေဖြည့် ${dep.id} အောင်မြင်`, body: `Wallet ထဲ ${dep.amountMmk.toLocaleString()} MMK ဝင်ရောက်ပြီး`, url: '/', type: 'wallet' });
  notifyUsersPush({ eventType: 'deposit_approved', prefKey: 'orders', targetUserId: user.userId, ctx: { id: dep.id, amount: dep.amountMmk, balance: user.walletBalanceMmk }, url: '/' });
  res.json({ ok: true, deposit: dep });
});

app.post('/api/admin/deposits/:id/reject', requireAdmin, (req, res) => {
  const dep = (db.deposits || []).find((d) => d.id === req.params.id);
  if (!dep) return res.status(404).json({ ok: false });
  dep.status = 'REJECTED'; dep.statusNote = req.body.reason || 'ပြေစာမမှန်ကန်ပါ။';
  saveDB();
  pushToUserInbox(dep.userId, { title: `ငွေဖြည့် ${dep.id} မအောင်မြင်`, body: dep.statusNote, url: '/', type: 'wallet' });
  notifyUsersPush({ eventType: 'deposit_rejected', prefKey: 'orders', targetUserId: dep.userId, ctx: { id: dep.id, reason: dep.statusNote }, url: '/' });
  res.json({ ok: true, deposit: dep });
});

app.post('/api/admin/orders/:id/approve', requireAdmin, async (req, res) => {
  const ord = (db.orders || []).find((o) => o.id === req.params.id);
  if (!ord) return res.status(404).json({ ok: false });
  if (ord.status === 'DELIVERED') return res.json({ ok: true, order: ord });
  try {
    const dlv = await deliverTopUpOrder(ord, getEnvRuntime());
    ord.status = 'DELIVERED'; ord.supplierRef = dlv.supplierRef; ord.statusNote = `ဂိမ်းထဲပို့ဆောင်ပြီး (${dlv.supplierRef})`;
    saveDB();
    pushToUserInbox(ord.userId, { title: `ဝယ်ယူမှု ${ord.id} အောင်မြင်`, body: `${ord.gameName} ${ord.packageTitle} ပို့ဆောင်ပြီး`, url: '/', type: 'order' });
    notifyUsersPush({ eventType: 'order_delivered', prefKey: 'orders', targetUserId: ord.userId, ctx: { orderId: ord.id, gameName: ord.gameName, packageTitle: ord.packageTitle, gameId: ord.gameId }, url: '/' });
    res.json({ ok: true, order: ord });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/api/admin/orders/:id/reject', requireAdmin, (req, res) => {
  const ord = (db.orders || []).find((o) => o.id === req.params.id);
  if (!ord) return res.status(404).json({ ok: false });
  ord.status = 'REJECTED'; ord.statusNote = req.body.reason || 'ပြေစာမမှန်ကန်၍ ပယ်ချပါသည်။';
  saveDB();
  pushToUserInbox(ord.userId, { title: `အော်ဒါ ${ord.id} မအောင်မြင်`, body: ord.statusNote, url: '/', type: 'order' });
  notifyUsersPush({ eventType: 'order_rejected', prefKey: 'orders', targetUserId: ord.userId, ctx: { orderId: ord.id, reason: ord.statusNote }, url: '/' });
  res.json({ ok: true, order: ord });
});

app.post('/api/admin/games', requireAdmin, (req, res) => {
  const { key, name, shortName, currencyName, requiresServerId, idPlaceholder, serverPlaceholder, eventTag, eventTitle, eventSubtitle, logoBase64, logoUrl } = req.body || {};
  const cleanKey = String(key || shortName || name || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!cleanKey || !name) return res.status(400).json({ ok: false, error: 'ဂိမ်း Key နှင့် အမည် ထည့်ပါ။' });
  let existing = db.games.find((g) => g.key === cleanKey);
  const finalLogo = (logoBase64 ? saveBase64Image(logoBase64, `game-${cleanKey}`) : null) || logoUrl || existing?.logo || '/assets/images/tivo-logo.png';
  if (existing) {
    existing.name = String(name).trim(); existing.shortName = String(shortName || name).trim();
    existing.currencyName = String(currencyName || existing.currencyName || 'Coins').trim();
    existing.requiresServerId = Boolean(requiresServerId); existing.logo = finalLogo; existing.active = true;
  } else {
    existing = {
      key: cleanKey, name: String(name).trim(), shortName: String(shortName || name).trim(), category: 'popular', active: true,
      eventTag: String(eventTag || 'NEW POPULAR GAME').trim(), eventTitle: String(eventTitle || `${shortName || name} Official Top-Up`).trim(),
      eventSubtitle: String(eventSubtitle || '၂၄ နာရီ စက္ကန့်ပိုင်းအတွင်း တိုက်ရိုက်ဝင်ရောက်သည်').trim(),
      logo: finalLogo, heroIcon: '/assets/images/item-dia.svg', currencyName: String(currencyName || 'Diamonds').trim(),
      requiresServerId: Boolean(requiresServerId), idPlaceholder: String(idPlaceholder || 'Player ID').trim(), serverPlaceholder: String(serverPlaceholder || 'Server').trim(),
      packages: [{ id: `${cleanKey}-starter`, supplierSku: `${cleanKey}_starter`, title: `Starter ${currencyName || 'Pack'}`, amount: 'Instant', bonus: 'Popular', priceMmk: 5000, discountPct: 0, badge: 'NEW', badgeTone: 'blue', icon: '/assets/images/item-dia.svg' }],
    };
    db.games.push(existing);
  }
  saveDB(); res.json({ ok: true, game: existing });
});
app.delete('/api/admin/games/:gameKey', requireAdmin, (req, res) => {
  if (['mlbb', 'pubg', 'freefire'].includes(req.params.gameKey)) return res.status(400).json({ ok: false, error: 'အဓိကဂိမ်း ၃ ခုကို ဖျက်၍မရပါ။' });
  db.games = db.games.filter((g) => g.key !== req.params.gameKey); saveDB(); res.json({ ok: true });
});

app.post('/api/admin/events', requireAdmin, (req, res) => {
  const { gameKey, tag, title, subtitle, ctaLabel, posterBase64, posterUrl } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'Event ခေါင်းစဉ် ထည့်ပါ။' });
  const img = (posterBase64 ? saveBase64Image(posterBase64, 'evt') : null) || String(posterUrl || '').trim();
  const evt = { id: `evt-${Date.now()}`, gameKey: String(gameKey || 'mlbb'), tag: String(tag || 'OFFICIAL GAME EVENT').trim(), title: String(title).trim(), subtitle: String(subtitle || '').trim(), ctaLabel: String(ctaLabel || 'အခုဝယ်မည်').trim(), posterUrl: img, active: true, createdAt: new Date().toISOString() };
  db.gameEvents.unshift(evt); saveDB(); res.json({ ok: true, event: evt });
});
app.delete('/api/admin/events/:id', requireAdmin, (req, res) => { db.gameEvents = (db.gameEvents || []).filter((e) => e.id !== req.params.id); saveDB(); res.json({ ok: true }); });

app.post('/api/admin/pricing/package', requireAdmin, (req, res) => {
  const { gameKey, id, title, amount, bonus, priceMmk, salePriceMmk, discountPct, badge, badgeTone, supplierSku } = req.body || {};
  const g = db.games.find((x) => x.key === gameKey);
  if (!g) return res.status(404).json({ ok: false, error: 'Game not found' });
  const basePrice = Math.max(0, Number(priceMmk) || 0);
  let calcDisc = Math.min(80, Math.max(0, Number(discountPct) || 0));
  if (salePriceMmk !== undefined && salePriceMmk !== '' && Number(salePriceMmk) > 0 && basePrice > Number(salePriceMmk)) {
    calcDisc = Math.min(80, Math.max(0, Math.round(((basePrice - Number(salePriceMmk)) / basePrice) * 100)));
  }
  let p = id ? g.packages.find((x) => x.id === id) : null;
  if (p) {
    if (title !== undefined) p.title = String(title).trim();
    if (amount !== undefined) p.amount = String(amount).trim();
    if (bonus !== undefined) p.bonus = String(bonus).trim();
    if (priceMmk !== undefined) p.priceMmk = basePrice;
    p.discountPct = calcDisc;
    if (badge !== undefined) p.badge = String(badge).trim();
    if (badgeTone !== undefined) p.badgeTone = String(badgeTone).trim() || 'blue';
    if (supplierSku !== undefined) p.supplierSku = String(supplierSku).trim();
    if (!p.badge && p.discountPct > 0) { p.badge = `-${p.discountPct}% OFF`; p.badgeTone = 'red'; }
  } else {
    const autoBadge = String(badge || (calcDisc > 0 ? `-${calcDisc}% OFF` : '')).trim();
    p = { id: `${gameKey}-${Date.now().toString().slice(-5)}`, supplierSku: String(supplierSku || `${gameKey}_sku`).trim(), title: String(title || 'New Pack').trim(), amount: String(amount || 'Direct').trim(), bonus: String(bonus || 'Instant').trim(), priceMmk: basePrice, discountPct: calcDisc, badge: autoBadge, badgeTone: badgeTone || (calcDisc > 0 ? 'red' : 'blue'), icon: g.heroIcon || g.logo };
    g.packages.push(p);
  }
  saveDB(); io.emit('assets:updated'); res.json({ ok: true, pkg: { ...p, finalPriceMmk: calcFinalPrice(p) } });
});

app.post('/api/admin/pricing/bulk-discount', requireAdmin, (req, res) => {
  const { gameKey, discountPct = 0, badgePrefix = '' } = req.body || {};
  const pct = Math.min(80, Math.max(0, Math.round(Number(discountPct) || 0)));
  const targets = gameKey === 'all' ? (db.games || []) : (db.games || []).filter((g) => g.key === gameKey);
  if (!targets.length) return res.status(404).json({ ok: false, error: 'Game not found' });
  let count = 0;
  targets.forEach((g) => {
    (g.packages || []).forEach((p) => {
      p.discountPct = pct;
      if (pct > 0) {
        p.badge = badgePrefix ? `${badgePrefix} -${pct}%` : `-${pct}% OFF`;
        p.badgeTone = 'red';
      } else if (String(p.badge || '').includes('%')) {
        p.badge = '';
      }
      count += 1;
    });
  });
  saveDB(); io.emit('assets:updated');
  res.json({ ok: true, updatedCount: count, discountPct: pct });
});
app.delete('/api/admin/pricing/package/:gameKey/:pkgId', requireAdmin, (req, res) => { const g = db.games.find((x) => x.key === req.params.gameKey); if (g) { g.packages = g.packages.filter((p) => p.id !== req.params.pkgId); saveDB(); } res.json({ ok: true }); });
app.post('/api/admin/exchange-rates', requireAdmin, (req, res) => { if (Number(req.body?.thbToMmk) > 0) db.exchangeRates.thbToMmk = Number(req.body.thbToMmk); if (Number(req.body?.usdToMmk) > 0) db.exchangeRates.usdToMmk = Number(req.body.usdToMmk); saveDB(); res.json({ ok: true, exchangeRates: db.exchangeRates }); });
app.get('/api/admin/test-groq', requireAdmin, async (req, res) => res.json(await testGroqConnection(getEnvRuntime())));
app.post('/api/admin/banks', requireAdmin, (req, res) => {
  const { key, accountName, accountNumber, promptPayId, note, qrBase64, enabled } = req.body || {};
  const b = db.banks.find((x) => x.key === key);
  if (!b) return res.status(404).json({ ok: false });
  if (accountName !== undefined) b.accountName = String(accountName).trim();
  if (accountNumber !== undefined) b.accountNumber = String(accountNumber).trim();
  if (promptPayId !== undefined) b.promptPayId = String(promptPayId).trim();
  if (note !== undefined) b.note = String(note).trim();
  if (typeof enabled === 'boolean') b.enabled = enabled;
  if (qrBase64) { const u = saveBase64Image(qrBase64, `qr-${key}`); if (u) b.qrUrl = u; }
  saveDB();
  io.emit('banks:updated', { banks: db.banks, paymentConfig: db.paymentConfig || { allBanksEnabled: true } });
  res.json({ ok: true, bank: b });
});

app.post('/api/admin/banks/master', requireAdmin, (req, res) => {
  const allBanksEnabled = Boolean(req.body?.allBanksEnabled);
  db.paymentConfig = { ...(db.paymentConfig || {}), allBanksEnabled };
  saveDB();
  io.emit('banks:updated', { banks: db.banks, paymentConfig: db.paymentConfig });
  addLog('INFO', `Admin ${allBanksEnabled ? 'ENABLED' : 'DISABLED'} all bank payments (Master Switch)`);
  res.json({ ok: true, paymentConfig: db.paymentConfig });
});
app.post('/api/admin/social-links', requireAdmin, (req, res) => {
  ['telegram', 'facebook', 'tiktok', 'messenger', 'youtube', 'viber'].forEach((k) => {
    if (req.body?.[k] !== undefined) db.socialLinks[k] = normalizeSocialUrl(k, req.body[k]);
  });
  saveDB();
  const payload = getNormalizedSocialPayload();
  io.emit('social:updated', payload);
  res.json({ ok: true, socialLinks: payload.socialUrls, ...payload });
});

app.post('/api/admin/regular-live', requireAdmin, (req, res) => {
  const b = req.body || {}; const rl = db.regularLive; const wasLive = rl.isLive;
  if (typeof b.isLive === 'boolean') rl.isLive = b.isLive;
  if (typeof b.autoEndEnabled === 'boolean') rl.autoEndEnabled = b.autoEndEnabled;
  if (b.title !== undefined) rl.title = stripRawUrls(b.title, '');
  if (b.description !== undefined) rl.description = stripRawUrls(b.description, '');
  if (b.activePlatform !== undefined) rl.activePlatform = String(b.activePlatform).trim();
  if (b.youtubeUrl !== undefined) rl.youtubeUrl = String(b.youtubeUrl).trim();
  if (b.facebookUrl !== undefined) rl.facebookUrl = String(b.facebookUrl).trim();
  if (b.tiktokUrl !== undefined) rl.tiktokUrl = String(b.tiktokUrl).trim();
  rl.updatedAt = new Date().toISOString(); saveDB();
  computeReactionSummary(rl); const safeRl = { ...rl }; delete safeRl.userReactions;
  io.emit('regular-live:updated', safeRl);
  if (!wasLive && rl.isLive) {
    pushToUserInbox(null, { title: 'တိုက်ရိုက် LIVE စတင်နေပါပြီ', body: rl.title || 'TIVO Live', url: '/live.html', type: 'live' });
    notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: rl.activePlatform.toUpperCase(), title: rl.title || 'TIVO Live' }, url: '/live.html' });
  }
  res.json({ ok: true, regularLive: rl });
});
app.post('/api/admin/live/check-status', requireAdmin, async (req, res) => { await liveMonitor.checkNow(); res.json({ ok: true, regularStatus: db.regularLive.lastProbeStatus, tournamentStatus: db.liveMatch.lastProbeStatus }); });
app.post('/api/admin/live', requireAdmin, (req, res) => {
  const b = req.body || {}; const lm = db.liveMatch; const wasLive = lm.isLive;
  if (typeof b.isLive === 'boolean') lm.isLive = b.isLive;
  if (typeof b.autoEndEnabled === 'boolean') lm.autoEndEnabled = b.autoEndEnabled;
  if (b.game !== undefined) lm.game = String(b.game);
  if (b.matchTitle !== undefined) lm.matchTitle = stripRawUrls(b.matchTitle, '');
  if (b.formatLabel !== undefined) lm.formatLabel = String(b.formatLabel);
  if (b.streamUrl !== undefined) lm.streamUrl = String(b.streamUrl).trim();
  if (b.streamType !== undefined) lm.streamType = String(b.streamType).trim();
  if (b.streamSources) lm.streamSources = { ...lm.streamSources, ...b.streamSources };
  if (b.teamAName !== undefined) lm.teamA.name = String(b.teamAName);
  if (b.teamBName !== undefined) lm.teamB.name = String(b.teamBName);
  if (b.teamAScore !== undefined) lm.teamA.score = Math.max(0, Number(b.teamAScore) || 0);
  if (b.teamBScore !== undefined) lm.teamB.score = Math.max(0, Number(b.teamBScore) || 0);
  if (b.teamALogoBase64) { const u = saveBase64Image(b.teamALogoBase64, 'live-ta'); if (u) lm.teamA.logo = u; }
  else if (b.teamALogoUrl !== undefined) lm.teamA.logo = String(b.teamALogoUrl).trim();
  if (b.teamBLogoBase64) { const u = saveBase64Image(b.teamBLogoBase64, 'live-tb'); if (u) lm.teamB.logo = u; }
  else if (b.teamBLogoUrl !== undefined) lm.teamB.logo = String(b.teamBLogoUrl).trim();
  if (b.seriesLabel !== undefined) lm.seriesLabel = String(b.seriesLabel).trim();
  if (b.casterName !== undefined) lm.casterName = String(b.casterName).trim();
  if (b.layoutMode !== undefined) lm.layoutMode = String(b.layoutMode).trim();
  if (Array.isArray(b.onScreenTexts)) {
    lm.onScreenTexts = b.onScreenTexts
      .map((x, i) => ({ id: String(x?.id || `ot-${Date.now()}-${i}`), text: String(x?.text || '').trim(), position: String(x?.position || 'bottom_ticker'), color: String(x?.color || '#38BDF8'), active: x?.active !== false }))
      .filter((x) => x.text)
      .slice(0, 30);
  }
  lm.updatedAt = new Date().toISOString(); saveDB();
  const safe = { ...lm }; delete safe.multistream; delete safe.userReactions;
  io.emit('live:match-updated', safe);
  if (!wasLive && lm.isLive) {
    pushToUserInbox(null, { title: `ပြိုင်ပွဲ LIVE — ${lm.teamA.name || 'Team A'} vs ${lm.teamB.name || 'Team B'}`, body: `${lm.game} • ${lm.matchTitle}`, url: '/live.html#tournament', type: 'live' });
    notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: lm.game, matchTitle: lm.matchTitle || 'Tournament Live' }, url: '/live.html#tournament' });
  }
  res.json({ ok: true, liveMatch: lm });
});
app.post('/api/admin/live/comment', requireAdmin, (req, res) => {
  const { channel = 'regular', text, replyTo = '' } = req.body || {};
  const clean = String(text || '').trim().slice(0, 320);
  if (!clean) return res.status(400).json({ ok: false });
  const c = { id: `c-adm-${Date.now()}`, channel: channel === 'tournament' ? 'tournament' : 'regular', userId: 'TIVO-OFFICIAL', userName: 'TIVO Official', avatar: '/assets/images/tivo-logo.png', isAdmin: true, replyTo: String(replyTo || '').trim(), text: clean, createdAt: new Date().toISOString() };
  if (c.channel === 'regular') db.regularComments.push(c); else db.comments.push(c);
  saveDB(); io.emit('live:new-comment', c); res.json({ ok: true, comment: c });
});

app.post('/api/admin/tournaments', requireAdmin, (req, res) => {
  const { title, gameKey = 'mlbb', format = '5vs5', prizePool = '', entryFeeMmk = 0, scheduleText = '', eventDate = '', regDeadline = '', serverInfo = '', rulesText = '', description = '', publicLink = '', officialGroupUrl = '', adminTelegramUrl = '', posterBase64 = '', imagesBase64 = [], videosBase64 = [] } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ပြိုင်ပွဲခေါင်းစဉ် ထည့်ပါ။' });
  const cleanGameKey = String(gameKey || 'mlbb').trim().toLowerCase();
  const gObj = db.games.find((x) => x.key === cleanGameKey);
  const images = saveMediaBatch(imagesBase64, `trn-img-${cleanGameKey}`, 'image', 15);
  const videos = saveMediaBatch(videosBase64, `trn-vid-${cleanGameKey}`, 'video', 5);
  const bannerUrl = posterBase64 ? (saveBase64Image(posterBase64, `trn-${cleanGameKey}`) || '') : (images[0] || '');
  const trn = { id: `TRN-${Date.now().toString().slice(-5)}`, title: String(title).trim(), gameKey: cleanGameKey, game: gObj?.name || cleanGameKey.toUpperCase(), gameShort: gObj?.shortName || cleanGameKey.toUpperCase(), gameLogo: gObj?.logo || `/assets/images/game-${cleanGameKey}.svg`, bannerUrl, images, videos, adminTelegramUrl: normalizeSocialUrl('telegram', adminTelegramUrl), format: String(format), prizePool: String(prizePool).trim(), entryFeeMmk: Math.max(0, Number(entryFeeMmk) || 0), scheduleText: String(scheduleText).trim(), eventDate: String(eventDate || '').trim(), regDeadline: String(regDeadline || '').trim(), serverInfo: String(serverInfo || 'SEA / Asia Official Server').trim(), rulesList: (Array.isArray(req.body?.rulesList) && req.body.rulesList.length
      ? req.body.rulesList.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 50)
      : String(rulesText || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 50)),
    rulesText: String(rulesText || (Array.isArray(req.body?.rulesList) ? req.body.rulesList.map((r, i) => `${i + 1}။ ${String(r || '').trim()}`).filter((x) => x.length > 3).join('\n') : '')).trim(), description: String(description).trim(), publicLink: String(publicLink || '').trim(), officialGroupUrl: String(officialGroupUrl).trim(), active: true, createdAt: new Date().toISOString() };
  db.tournaments.unshift(trn); saveDB(); io.emit('tournaments:updated');
  pushToUserInbox(null, { title: `ပြိုင်ပွဲအသစ် — ${trn.title}`, body: `${trn.game} • ${trn.prizePool}`, url: '/arena.html#tournaments', type: 'tournament' });
  notifyUsersPush({ eventType: 'tournament_announced', prefKey: 'tournaments', ctx: { title: trn.title, game: trn.game, prize: trn.prizePool }, url: '/arena.html#tournaments' });
  res.json({ ok: true, tournament: trn });
});
app.post('/api/admin/tournaments/:id/toggle', requireAdmin, (req, res) => { const t = db.tournaments.find((x) => x.id === req.params.id); if (t) { t.active = !t.active; saveDB(); io.emit('tournaments:updated'); } res.json({ ok: true }); });
app.delete('/api/admin/tournaments/:id', requireAdmin, (req, res) => { db.tournaments = db.tournaments.filter((x) => x.id !== req.params.id); saveDB(); io.emit('tournaments:updated'); res.json({ ok: true }); });
app.put('/api/admin/tournaments/:id', requireAdmin, (req, res) => {
  const t = (db.tournaments || []).find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ ok: false, error: 'Tournament not found' });
  const { title, format, prizePool, entryFeeMmk, scheduleText, eventDate, regDeadline, serverInfo, rulesText, description, publicLink, officialGroupUrl, adminTelegramUrl, posterBase64, imagesBase64, videosBase64 } = req.body || {};
  if (title !== undefined) t.title = String(title).trim();
  if (format !== undefined) t.format = String(format).trim();
  if (prizePool !== undefined) t.prizePool = String(prizePool).trim();
  if (entryFeeMmk !== undefined) t.entryFeeMmk = Math.max(0, Number(entryFeeMmk) || 0);
  if (scheduleText !== undefined) t.scheduleText = String(scheduleText).trim();
  if (eventDate !== undefined) t.eventDate = String(eventDate).trim();
  if (regDeadline !== undefined) t.regDeadline = String(regDeadline).trim();
  if (serverInfo !== undefined) t.serverInfo = String(serverInfo).trim();
  if (rulesText !== undefined) t.rulesText = String(rulesText).trim();
  if (description !== undefined) t.description = String(description).trim();
  if (publicLink !== undefined) t.publicLink = String(publicLink).trim();
  if (officialGroupUrl !== undefined) t.officialGroupUrl = String(officialGroupUrl).trim();
  if (adminTelegramUrl !== undefined) t.adminTelegramUrl = normalizeSocialUrl('telegram', adminTelegramUrl);
  if (posterBase64) { const bu = saveBase64Image(posterBase64, `trn-${t.gameKey || 'mlbb'}`); if (bu) t.bannerUrl = bu; }
  if (Array.isArray(imagesBase64) && imagesBase64.length) { t.images = saveMediaBatch(imagesBase64, `trn-img-${t.gameKey || 'mlbb'}`, 'image', 15); if (!t.bannerUrl && t.images[0]) t.bannerUrl = t.images[0]; }
  if (Array.isArray(videosBase64) && videosBase64.length) { t.videos = saveMediaBatch(videosBase64, `trn-vid-${t.gameKey || 'mlbb'}`, 'video', 5); }
  saveDB(); io.emit('tournaments:updated');
  res.json({ ok: true, tournament: t });
});

// Strict Post-Payment Approved Organizer Chat (ONLY APPROVED paying squads can message!)
app.post('/api/tournaments/registrations/:id/chat', requireAuth, (req, res) => {
  const reg = (db.registrations || []).find((r) => r.id === req.params.id && r.userId === req.authUser.userId);
  if (!reg) return res.status(404).json({ ok: false, error: 'စာရင်းမတွေ့ပါ။' });
  if (reg.status !== 'APPROVED') return res.status(403).json({ ok: false, error: 'ငွေပေးချေမှုနှင့် ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီးမှသာ တရားဝင် ပွဲစီစဉ်သူနှင့် ဆက်သွယ်နိုင်ပါမည်။' });
  const text = String(req.body?.text || '').trim().slice(0, 400);
  if (!text) return res.status(400).json({ ok: false, error: 'စာသားရေးပါ။' });
  reg.messages = reg.messages || [];
  const msg = { id: `rc-${Date.now()}`, sender: 'user', senderName: req.authUser.name, text, createdAt: new Date().toISOString() };
  reg.messages.push(msg);
  saveDB();
  io.emit('tournaments:updated');
  res.json({ ok: true, message: msg, messages: reg.messages });
});

app.post('/api/admin/registrations/:id/chat', requireAdmin, (req, res) => {
  const reg = (db.registrations || []).find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ ok: false, error: 'Registration not found' });
  const text = String(req.body?.text || '').trim().slice(0, 400);
  if (!text) return res.status(400).json({ ok: false, error: 'စာသားရေးပါ။' });
  reg.messages = reg.messages || [];
  const msg = { id: `rc-adm-${Date.now()}`, sender: 'official', senderName: 'TIVO Official Organizer', text, createdAt: new Date().toISOString() };
  reg.messages.push(msg);
  saveDB();
  pushToUserInbox(reg.userId, { title: `ပြိုင်ပွဲစီစဉ်သူမှ စာပို့ထားသည် (${reg.squadName})`, body: text, url: '/arena.html#tournaments', type: 'tournament' });
  io.emit('tournaments:updated');
  res.json({ ok: true, message: msg, messages: reg.messages });
});


app.post('/api/admin/registrations/:id/approve', requireAdmin, (req, res) => {
  const reg = db.registrations.find((r) => r.id === req.params.id || String(r.regCode || '') === String(req.params.id || ''));
  if (!reg) return res.status(404).json({ ok: false, error: 'စာရင်းမတွေ့ပါ' });
  const {
    status = 'APPROVED', opponent = '', matchTime = '', roomId = '', roomPass = '',
    officialLink = '', tgAdminLink = '', customLinks = [], screenPath = '/live.html#tournament', note = ''
  } = req.body || {};
  reg.status = status === 'REJECTED' ? 'REJECTED' : 'APPROVED';
  if (reg.status === 'APPROVED') {
    const cleanGpLink = normalizeSocialUrl('telegram', officialLink);
    const cleanAdmTg = normalizeSocialUrl('telegram', tgAdminLink);
    const cleanCustom = (Array.isArray(customLinks) ? customLinks : [])
      .map((x) => {
        const title = String(x?.title || x?.label || '').trim();
        let url = String(x?.url || '').trim();
        if (url && !/^https?:\/\//i.test(url) && !url.startsWith('/')) {
          url = url.startsWith('@') ? `https://t.me/${url.slice(1)}` : `https://${url}`;
        }
        return title && url ? { title, url } : null;
      })
      .filter(Boolean);
    reg.customLinks = cleanCustom;
    reg.matchup = {
      opponent: String(opponent).trim(),
      matchTime: String(matchTime).trim(),
      roomId: String(roomId).trim(),
      roomPass: String(roomPass).trim(),
      tgGroupLink: cleanGpLink,
      tgAdminLink: cleanAdmTg,
      updatedAt: new Date().toISOString(),
    };
    const links = [];
    if (cleanGpLink) links.push({ label: 'Telegram Group / Channel ဝင်ရန်', url: cleanGpLink, external: true, kind: 'tg_group' });
    if (cleanAdmTg) links.push({ label: 'Admin Telegram ဆက်သွယ်ရန်', url: cleanAdmTg, external: true, kind: 'tg_admin' });
    const trn = db.tournaments.find((t) => t.id === reg.tournamentId);
    if (trn?.officialGroupUrl) {
      const tgp = normalizeSocialUrl('telegram', trn.officialGroupUrl);
      if (tgp && !links.some((l) => l.url === tgp)) links.push({ label: 'Telegram Group / Channel ဝင်ရန်', url: tgp, external: true, kind: 'tg_group' });
    }
    if (trn?.adminTelegramUrl) {
      const tadm = normalizeSocialUrl('telegram', trn.adminTelegramUrl);
      if (tadm && !links.some((l) => l.url === tadm)) links.push({ label: 'Admin Telegram ဆက်သွယ်ရန်', url: tadm, external: true, kind: 'tg_admin' });
    }
    cleanCustom.forEach((cl) => {
      links.push({ label: cl.title, url: cl.url, external: !cl.url.startsWith('/'), kind: 'custom' });
    });
    links.push({ label: 'ပြိုင်ပွဲ Live ကြည့်မည်', url: String(screenPath || '/live.html#tournament').trim(), external: false, kind: 'live' });
    reg.officialLinks = links;
    reg.note = note || `ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီးပါပြီ (ID #${reg.regCode})။ Admin ထံ ဆက်သွယ်ရာတွင် စာရင်းနံပါတ် ၄ လုံး (#${reg.regCode}) ကိုပါ ပေးပို့ပါ။`;
    pushToUserInbox(reg.userId, {
      title: `ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီး #${reg.regCode} (${reg.squadName})`,
      body: `${reg.tournamentTitle} • Group လင့်ခ်နှင့် Admin ဆက်သွယ်ရန် ရောက်ရှိပါပြီ။ Admin ထံ #${reg.regCode} ကိုပါ ပေးပို့ပါ။`,
      url: '/arena.html#tournaments',
      externalUrl: cleanGpLink || '',
      type: 'tournament',
    });
    notifyUsersPush({
      eventType: 'tournament_approved',
      prefKey: 'tournaments',
      targetUserId: reg.userId,
      ctx: { regCode: reg.regCode, squadName: reg.squadName, tournamentTitle: reg.tournamentTitle },
      url: '/arena.html#tournaments',
      externalUrl: cleanGpLink || '',
    });
  } else {
    reg.note = note || 'စာရင်းအချက်အလက် မပြည့်စုံ၍ လက်မခံနိုင်ပါ။';
    pushToUserInbox(reg.userId, { title: `ပြိုင်ပွဲစာရင်း မအောင်မြင်ပါ #${reg.regCode}`, body: `${reg.squadName}: ${reg.note}`, url: '/arena.html#tournaments', type: 'tournament' });
    notifyUsersPush({ eventType: 'tournament_rejected', prefKey: 'tournaments', targetUserId: reg.userId, ctx: { regCode: reg.regCode, squadName: reg.squadName, reason: reg.note }, url: '/arena.html#tournaments' });
  }
  saveDB();
  io.emit('tournament:registration-updated', { userId: reg.userId, regId: reg.id, regCode: reg.regCode, status: reg.status });
  res.json({ ok: true, registration: reg });
});


// FULL RECORD DELETION (ADMIN REGISTRATIONS + USER OWN REGISTRATIONS, ORDERS, DEPOSITS, WAGERS)
app.delete('/api/admin/registrations/:id', requireAdmin, (req, res) => {
  db.registrations = (db.registrations || []).filter((r) => r.id !== req.params.id);
  saveDB(); io.emit('tournaments:updated');
  res.json({ ok: true });
});

app.delete('/api/tournaments/registrations/:id', requireAuth, (req, res) => {
  const before = (db.registrations || []).length;
  db.registrations = (db.registrations || []).filter((r) => !(r.id === req.params.id && r.userId === req.authUser.userId));
  if (db.registrations.length < before) { saveDB(); io.emit('tournaments:updated'); }
  res.json({ ok: true });
});

app.delete('/api/orders/:id', requireAuth, (req, res) => {
  const before = (db.orders || []).length;
  db.orders = (db.orders || []).filter((o) => !(o.id === req.params.id && o.userId === req.authUser.userId));
  if (db.orders.length < before) saveDB();
  res.json({ ok: true });
});

app.delete('/api/wallet/deposits/:id', requireAuth, (req, res) => {
  const before = (db.deposits || []).length;
  db.deposits = (db.deposits || []).filter((d) => !(d.id === req.params.id && d.userId === req.authUser.userId));
  if (db.deposits.length < before) saveDB();
  res.json({ ok: true });
});

app.delete('/api/wagers/:id/my-record', requireAuth, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.json({ ok: true });
  const uid = req.authUser.userId;
  if (w.creatorUserId === uid) {
    db.wagers = (db.wagers || []).filter((x) => x.id !== req.params.id);
  } else {
    w.challengers = (w.challengers || []).filter((c) => c.userId !== uid);
  }
  saveDB(); io.emit('wagers:updated');
  res.json({ ok: true });
});

app.post('/api/admin/wagers', requireAdmin, (req, res) => {
  const {
    gameKey = 'mlbb', mode = '1vs1', stakeMmk, title, playerAName = '', playerBName = '',
    heroA = null, heroB = null, scheduleTime = '', laneOrMap = '', contactTelegram = '', contactPhone = '',
    officialLink = '', rulesNote = '', autoJoin = true, posterBase64 = '', videoBase64 = '', imagesBase64 = [], videosBase64 = []
  } = req.body || {};
  const stake = Math.round(Number(stakeMmk) || 0);
  if (stake < 1000) return res.status(400).json({ ok: false, error: 'ကြေးပမာဏ ထည့်ပါ။' });
  const cleanMode = sanitizeWagerMode(mode);
  const gObj = db.games.find((g) => g.key === gameKey);
  const images = saveMediaBatch(imagesBase64, 'adm-wgr-img', 'image', 15);
  const videos = saveMediaBatch(videosBase64, 'adm-wgr-vid', 'video', 5);
  const posterUrl = posterBase64 ? (saveBase64Image(posterBase64, 'adm-wgr') || '') : (images[0] || '');
  const vidRes = videoBase64 ? saveBase64Media(videoBase64, 'adm-wgr-vid') : null;
  if (vidRes?.url && !videos.includes(vidRes.url)) videos.unshift(vidRes.url);
  const normA = heroA && typeof heroA === 'object' ? { key: String(heroA.key || ''), name: String(heroA.name || '').trim(), role: String(heroA.role || '').trim(), image: String(heroA.image || '').trim() } : { key: '', name: '', role: '', image: '' };
  const normB = heroB && typeof heroB === 'object' ? { key: String(heroB.key || ''), name: String(heroB.name || '').trim(), role: String(heroB.role || '').trim(), image: String(heroB.image || '').trim() } : { key: '', name: '', role: '', image: '' };

  const hasPresetOpponent = Boolean(String(playerBName || '').trim());
  const wager = {
    id: `WGR-ADM-${Date.now().toString().slice(-5)}`,
    isOfficial: true,
    creatorUserId: 'ADMIN',
    creatorName: String(playerAName || 'TIVO Official Arena').trim(),
    creatorAvatar: '/assets/images/tivo-logo.png',
    gameKey: String(gameKey).toLowerCase(),
    gameName: gObj?.shortName || String(gameKey).toUpperCase(),
    mode: cleanMode,
    stakeMmk: stake,
    currency: 'MMK',
    title: String(title || `TIVO Official ${stake.toLocaleString()} MMK ကြေးပွဲ — ${gObj?.shortName || gameKey.toUpperCase()} ${cleanMode}`).trim(),
    ign: String(playerAName || 'TIVO Official Host').trim(),
    gameId: 'OFFICIAL',
    heroA: normA,
    heroB: normB,
    scheduleTime: String(scheduleTime || '').trim(),
    laneOrMap: String(laneOrMap || '').trim(),
    contactTelegram: String(contactTelegram || db.socialLinks?.telegram || '').trim(),
    contactPhone: String(contactPhone || '').trim(),
    directLink: String(officialLink || '').trim(),
    officialLink: String(officialLink || '').trim(),
    posterUrl,
    videoUrl: vidRes ? vidRes.url : '',
    autoJoin: !hasPresetOpponent && autoJoin !== false,
    rulesNote: String(rulesNote || 'TIVO Admin တိုက်ရိုက်စီစဉ်သော သီးသန့်ကြေးပွဲ (100% Referee Verified)').trim(),
    status: hasPresetOpponent ? 'MATCHED' : 'OPEN',
    challengers: hasPresetOpponent ? [{
      id: `CH-ADM-${Date.now().toString().slice(-4)}`,
      userId: 'PRESET',
      name: String(playerBName).trim(),
      avatar: '/assets/images/team-omega.svg',
      ign: String(playerBName).trim(),
      hero: normB,
      contactTelegram: '',
      contactPhone: '',
      createdAt: new Date().toISOString(),
    }] : [],
    messages: [{
      id: `wm-adm-init-${Date.now()}`,
      senderId: 'ADMIN',
      senderName: 'TIVO Official Referee',
      isAdmin: true,
      text: `Admin သီးသန့်ကြေးပွဲ ကြေညာလိုက်ပါပြီ! ${gObj?.shortName || gameKey.toUpperCase()} ${cleanMode} • ${stake.toLocaleString()} MMK${scheduleTime ? ` • အချိန်: ${scheduleTime}` : ''}`,
      createdAt: new Date().toISOString(),
    }],
    paymentProofs: [],
    roomInfo: '',
    winner: '',
    createdAt: new Date().toISOString(),
  };
  db.wagers.unshift(wager);
  saveDB();
  io.emit('wagers:updated');
  pushToUserInbox(null, { title: `Admin ကြေးပွဲအသစ် — ${wager.gameName} ${wager.mode}`, body: `${stake.toLocaleString()} MMK • ${wager.title}`, url: '/arena.html#wagers', type: 'wager' });
  notifyUsersPush({ eventType: 'wager_update', prefKey: 'tournaments', ctx: { game: wager.gameName, mode: wager.mode, preview: `${wager.title} (${stake.toLocaleString()} MMK)` }, url: '/arena.html#wagers' });
  res.json({ ok: true, wager });
});

app.post('/api/admin/wagers/:id/update', requireAdmin, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false });
  ['status', 'officialLink', 'directLink', 'roomInfo', 'winner', 'scheduleTime'].forEach((k) => { if (req.body?.[k] !== undefined) w[k] = String(req.body[k]).trim(); });
  saveDB(); io.emit('wagers:updated'); io.emit(`wager:room:${w.id}`, { wager: w });
  res.json({ ok: true, wager: w });
});

app.post('/api/admin/wagers/:id/chat', requireAdmin, (req, res) => {
  const w = (db.wagers || []).find((x) => x.id === req.params.id);
  if (!w) return res.status(404).json({ ok: false });
  const text = String(req.body?.text || '').trim().slice(0, 600);
  if (!text) return res.status(400).json({ ok: false });
  const msg = { id: `wm-ref-${Date.now()}`, senderId: 'ADMIN', senderName: 'TIVO Official Referee', avatar: '/assets/images/tivo-logo.png', isAdmin: true, text, createdAt: new Date().toISOString() };
  w.messages = w.messages || [];
  w.messages.push(msg);
  saveDB();
  io.emit(`wager:chat:${w.id}`, msg);
  io.emit('wagers:updated');
  res.json({ ok: true, message: msg });
});

app.delete('/api/admin/wagers/:id', requireAdmin, (req, res) => {
  db.wagers = (db.wagers || []).filter((x) => x.id !== req.params.id);
  saveDB(); io.emit('wagers:updated'); res.json({ ok: true });
});

app.post('/api/admin/wager-requests/:id/publish', requireAdmin, (req, res) => {
  const r = (db.wagerRequests || []).find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ ok: false });
  r.status = 'PUBLISHED';
  const gObj = db.games.find((g) => g.key === r.gameKey);
  const wager = {
    id: `WGR-ADM-${Date.now().toString().slice(-5)}`,
    isOfficial: true,
    creatorUserId: r.userId,
    creatorName: `${r.userName} (Admin Hosted)`,
    creatorAvatar: '/assets/images/tivo-logo.png',
    gameKey: r.gameKey,
    gameName: gObj?.shortName || r.gameKey.toUpperCase(),
    mode: r.mode,
    stakeMmk: r.stakeMmk,
    currency: 'MMK',
    title: `${r.stakeMmk.toLocaleString()} MMK ကြေးပွဲ — ${r.ign}${r.heroName ? ` (${r.heroName})` : ''}`,
    ign: r.ign,
    gameId: 'HOSTED',
    heroA: { key: '', name: r.heroName || '', role: 'Featured', image: '' },
    heroB: { key: '', name: '', role: '', image: '' },
    scheduleTime: r.scheduleTime || 'Tonight',
    contactTelegram: r.contactTelegram || db.socialLinks?.telegram || '',
    contactPhone: r.contactPhone || '',
    directLink: '',
    officialLink: '',
    posterUrl: '',
    videoUrl: '',
    autoJoin: true,
    rulesNote: r.note || 'Admin မှ အတည်ပြုတင်ပေးထားသော သီးသန့်ကြေးပွဲ',
    status: 'OPEN',
    challengers: [],
    messages: [{ id: `wm-pub-${Date.now()}`, senderId: 'ADMIN', senderName: 'TIVO Official Referee', isAdmin: true, text: `Admin မှ ${r.ign} ၏ ${r.stakeMmk.toLocaleString()} MMK (${r.mode}) ကြေးပွဲကို တရားဝင်တင်ပေးလိုက်ပါပြီ!`, createdAt: new Date().toISOString() }],
    paymentProofs: [],
    roomInfo: '',
    winner: '',
    createdAt: new Date().toISOString(),
  };
  db.wagers.unshift(wager);
  saveDB();
  io.emit('wagers:updated');
  pushToUserInbox(r.userId, { title: 'သင့်ကြေးပွဲတောင်းဆိုမှုကို Admin တင်ပေးလိုက်ပါပြီ!', body: wager.title, url: '/arena.html#wagers', type: 'wager' });
  res.json({ ok: true, wager });
});

app.post('/api/admin/highlights', requireAdmin, (req, res) => {
  const { game, title, summary, videoUrl, uploadedVideoUrl, duration, thumbnailBase64 } = req.body || {};
  if (!title) return res.status(400).json({ ok: false, error: 'ခေါင်းစဉ်ထည့်ပါ။' });
  const thumb = thumbnailBase64 ? saveBase64Image(thumbnailBase64, 'hl') : '/assets/images/tivo-logo.png';
  const finalVideo = String(uploadedVideoUrl || videoUrl || '').trim();
  const item = { id: `hl-${Date.now()}`, type: 'highlight', game: game || 'MLBB', title: String(title).trim(), summary: String(summary || '').trim(), videoUrl: finalVideo, duration: String(duration || '').trim(), isUploadedFile: Boolean(uploadedVideoUrl) || finalVideo.startsWith('/uploads/'), thumbnail: thumb, views: 0, likes: 0, likedBy: [], createdAt: new Date().toISOString() };
  db.highlights.unshift(item); saveDB(); io.emit('highlights:updated', item);
  notifyUsersPush({ eventType: 'highlight_published', prefKey: 'live', ctx: { title: item.title, game: item.game }, url: '/live.html#highlights' });
  res.json({ ok: true, item });
});
app.delete('/api/admin/highlights/:id', requireAdmin, (req, res) => { db.highlights = db.highlights.filter((h) => h.id !== req.params.id); saveDB(); io.emit('highlights:updated'); res.json({ ok: true }); });

app.post('/api/admin/support/:threadId/reply', requireAdmin, (req, res) => {
  const thread = db.supportThreads.find((t) => t.id === req.params.threadId);
  if (!thread) return res.status(404).json({ ok: false });
  const cleanText = String(req.body.text || '').trim();
  if (!cleanText) return res.status(400).json({ ok: false });
  thread.messages.push({ id: `m-adm-${Date.now()}`, sender: 'admin', senderName: 'TIVO Support Team', text: cleanText, createdAt: new Date().toISOString() });
  thread.unreadByAdmin = 0; thread.aiEnabled = Boolean(req.body.resolve); thread.escalated = !req.body.resolve; thread.updatedAt = new Date().toISOString();
  saveDB(); io.emit(`support:thread:${thread.id}`, { thread }); io.emit('admin:support-update', thread);
  pushToUserInbox(thread.userId, { title: 'TIVO ဝန်ဆောင်မှုအဖွဲ့မှ အကြောင်းပြန်ထားပါသည်', body: cleanText.slice(0, 140), url: '/support.html', type: 'support' });
  notifyUsersPush({ eventType: 'support_reply', prefKey: 'enabled', targetUserId: thread.userId, ctx: { preview: cleanText.slice(0, 110) }, url: '/support.html' });
  res.json({ ok: true, thread });
});
app.post('/api/admin/notify-user', requireAdmin, async (req, res) => {
  const { targetUserId, targetUserIds, title, body, url, sendToSupportChat = false } = req.body || {};
  if (!body || !String(body).trim()) return res.status(400).json({ ok: false, error: 'စာသား ရေးပါ။' });
  const cleanTitle = String(title || 'TIVO SHOP').trim();
  const cleanBody = String(body).trim();
  const cleanUrl = String(url || '/').trim();
  const translations = await buildNotificationTranslations(cleanTitle, cleanBody);
  const idList = Array.isArray(targetUserIds) && targetUserIds.length
    ? targetUserIds.map((x) => String(x).trim()).filter(Boolean)
    : (targetUserId && String(targetUserId).trim() ? [String(targetUserId).trim()] : []);

  let inboxDelivered = 0;
  let pushSent = 0;
  if (idList.length) {
    for (const uid of idList) {
      const uObj = (db.users || []).find((x) => x.userId === uid); const uLg = ['my','en','th'].includes(uObj?.lang) ? uObj.lang : 'my';
      inboxDelivered += pushToUserInbox(uid, { title: translations[uLg]?.title || cleanTitle, body: translations[uLg]?.body || cleanBody, translations, url: cleanUrl, type: 'admin' });
      pushSent += await notifyUsersPush({ eventType: 'support_reply', prefKey: 'enabled', targetUserId: uid, ctx: { preview: `${cleanTitle}: ${cleanBody}` }, url: cleanUrl });
      if (sendToSupportChat) {
        const u = (db.users || []).find((x) => x.userId === uid);
        if (u) {
          let th = db.supportThreads.find((t) => t.userId === uid);
          if (!th) { th = { id: `THR-${uid}`, userId: uid, userName: u.name, aiEnabled: false, escalated: false, unreadByAdmin: 0, messages: [], updatedAt: new Date().toISOString() }; db.supportThreads.unshift(th); }
          th.messages.push({ id: `m-adm-${Date.now()}-${Math.floor(Math.random()*999)}`, sender: 'admin', senderName: 'TIVO Official Support', text: `[${cleanTitle}] ${cleanBody}`, createdAt: new Date().toISOString() });
          th.updatedAt = new Date().toISOString();
          io.emit(`support:thread:${th.id}`, { thread: th });
        }
      }
    }
    if (sendToSupportChat) saveDB();
  } else {
    inboxDelivered = pushToUserInbox(null, { title: cleanTitle, body: cleanBody, translations, url: cleanUrl, type: 'admin' });
    pushSent = await notifyUsersPush({ eventType: 'support_reply', prefKey: 'enabled', targetUserId: null, ctx: { preview: `${cleanTitle}: ${cleanBody}` }, url: cleanUrl });
  }
  res.json({ ok: true, inboxDelivered, pushSent });
});
app.post('/api/admin/ban', requireAdmin, (req, res) => {
  const { userId, userName, hours, permanent, reason } = req.body || {};
  if (!userId) return res.status(400).json({ ok: false, error: 'User ID required' });
  const u = (db.users || []).find((x) => x.userId === userId);
  db.bans = (db.bans || []).filter((b) => b.userId !== userId);
  const hrs = permanent ? null : Math.max(1, Number(hours) || 24);
  const ban = { userId, userName: userName || u?.name || userId, permanent: Boolean(permanent), hours: hrs, expiresAt: permanent ? null : new Date(Date.now() + hrs * 3600000).toISOString(), reason: String(reason || 'စည်းကမ်းချိုးဖောက်မှု').trim(), createdAt: new Date().toISOString() };
  db.bans.unshift(ban);
  addLog('WARN', `Admin ${permanent ? 'permanently blocked' : `temp-blocked (${hrs}h)`} ${ban.userName} (${userId}): ${ban.reason}`);
  saveDB();
  pushToUserInbox(userId, { title: permanent ? 'အကောင့် အမြဲတမ်း Block ခံရပါသည်' : `အကောင့် ယာယီ Block (${hrs} နာရီ)`, body: `အကြောင်းပြချက်: ${ban.reason}`, url: '/support.html', type: 'ban' });
  io.emit('live:user-banned', ban);
  res.json({ ok: true, ban });
});

// DEDICATED BAN APPEAL SYSTEM (USER SUBMIT & STATUS + ADMIN REVIEW/UNBLOCK)
app.get('/api/appeals/me', requireAuth, (req, res) => {
  const uid = req.authUser.userId;
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    ban: getActiveBan(uid) || null,
    appeals: (db.appeals || []).filter((a) => a.userId === uid).slice(0, 10),
  });
});

app.post('/api/appeals', requireAuth, (req, res) => {
  const u = req.authUser;
  const ban = getActiveBan(u.userId);
  if (!ban) return res.status(400).json({ ok: false, error: 'သင့်အကောင့်သည် လက်ရှိ Block ခံထားရခြင်း မရှိပါ။' });
  const existingPending = (db.appeals || []).find((a) => a.userId === u.userId && a.status === 'PENDING');
  if (existingPending) return res.status(400).json({ ok: false, error: 'သင့်အယူခံတင်သွင်းချက်ကို စစ်ဆေးစောင့်ဆိုင်းနေဆဲဖြစ်ပါသည်။', appeal: existingPending });
  const message = String(req.body?.message || '').trim().slice(0, 1200);
  const contact = String(req.body?.contact || u.phone || u.email || '').trim().slice(0, 120);
  const proofUrl = req.body?.proofBase64 ? (saveBase64Image(req.body.proofBase64, 'appeal-proof') || '') : '';
  if (!message) return res.status(400).json({ ok: false, error: 'အယူခံဝင်ရသည့် အကြောင်းပြချက် ရေးထည့်ပါ။' });
  const appeal = {
    id: `APL-${Date.now().toString().slice(-6)}`,
    userId: u.userId,
    userName: u.name,
    userAvatar: u.avatar || '/assets/images/tivo-logo.png',
    contact,
    banReason: ban.reason || 'Rule violation',
    banPermanent: Boolean(ban.permanent),
    banExpiresAt: ban.expiresAt || null,
    message,
    proofUrl,
    status: 'PENDING',
    adminNote: '',
    createdAt: new Date().toISOString(),
    reviewedAt: null,
  };
  db.appeals = db.appeals || [];
  db.appeals.unshift(appeal);
  addLog('WARN', `Ban Appeal submitted by ${u.name} (${u.userId}): ${appeal.id}`);
  saveDB();
  io.emit('appeals:updated', appeal);
  notifyAdminsPush({ title: `အယူခံအသစ် — ${u.name}`, body: message.slice(0, 110), url: '/admin.html' });
  res.json({ ok: true, appeal });
});

app.post('/api/admin/appeals/:id/resolve', requireAdmin, (req, res) => {
  const apl = (db.appeals || []).find((a) => a.id === req.params.id);
  if (!apl) return res.status(404).json({ ok: false, error: 'Appeal not found' });
  const decision = String(req.body?.decision || '').toUpperCase();
  const adminNote = String(req.body?.adminNote || '').trim().slice(0, 400);
  if (!['APPROVE', 'REJECT'].includes(decision)) return res.status(400).json({ ok: false, error: 'Invalid decision' });
  apl.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  apl.adminNote = adminNote || (decision === 'APPROVE' ? 'အယူခံကို လက်ခံပြီး အကောင့်ပြန်ဖွင့်ပေးလိုက်ပါပြီ။' : 'စစ်ဆေးချက်အရ အယူခံကို လက်မခံနိုင်ပါ။');
  apl.reviewedAt = new Date().toISOString();
  if (decision === 'APPROVE') {
    db.bans = (db.bans || []).filter((b) => b.userId !== apl.userId);
    io.emit('live:user-unbanned', { userId: apl.userId, appeal: apl });
    pushToUserInbox(apl.userId, { title: 'အယူခံ အောင်မြင်ပါသည် — အကောင့်ပြန်ဖွင့်ပြီး', body: apl.adminNote, url: '/', type: 'appeal' });
  } else {
    io.emit('appeals:updated', apl);
    pushToUserInbox(apl.userId, { title: 'အယူခံစစ်ဆေးမှု ရလဒ်', body: apl.adminNote, url: '/', type: 'appeal' });
  }
  addLog('INFO', `Admin ${apl.status} appeal ${apl.id} for ${apl.userName}`);
  saveDB();
  res.json({ ok: true, appeal: apl });
});

app.post('/api/admin/unban', requireAdmin, (req, res) => { db.bans = db.bans.filter((b) => b.userId !== req.body.userId); saveDB(); io.emit('live:user-unbanned', { userId: req.body.userId }); res.json({ ok: true }); });

// SOCKET.IO
const liveViewerSockets = new Set();
let activeRecordLiveStream = null;

io.use(async (socket, next) => { try { const v = await v52Engine.checkSocketGeo(socket); if (v && v.blocked) return next(new Error('GEO_BLOCKED: ' + v.reason)); } catch (_) {} next(); });
io.on('connection', (socket) => {
  socket.on('live:join', () => {
    liveViewerSockets.add(socket.id);
    io.emit('live:viewers', liveViewerSockets.size);
    if (activeRecordLiveStream?.initChunk) {
      socket.emit('live:record-started', { channel: activeRecordLiveStream.channel || 'tournament', mimeType: activeRecordLiveStream.mimeType, hasAudio: activeRecordLiveStream.hasAudio, initChunk: activeRecordLiveStream.initChunk });
    }
  });

  socket.on('live:react', ({ channel = 'tournament', userId = '', reaction = 'like', mode = 'pick' } = {}, ack) => {
    const uid = String(userId || `SOCK-${socket.id}`).trim();
    const target = channel === 'regular' ? db.regularLive : db.liveMatch;
    target.userReactions = target.userReactions && typeof target.userReactions === 'object' ? target.userReactions : {};
    const prev = target.userReactions[uid] || null;
    const next = mode === 'toggle' ? (prev ? null : 'like') : (prev === reaction ? null : (VALID_REACTIONS.includes(reaction) ? reaction : 'like'));
    if (next) target.userReactions[uid] = next; else delete target.userReactions[uid];
    const summary = computeReactionSummary(target);
    saveDB();
    io.emit('live:reactions-updated', { channel, likes: summary.likes, reactions: summary.reactions, actorId: uid, actorReaction: next });
    ack && ack({ ok: true, myReaction: next, likes: summary.likes, reactions: summary.reactions });
  });

  socket.on('live:comment', (payload, ack) => {
    const { channel = 'tournament', userId, userName, avatar, text, replyTo = '' } = payload || {};
    const clean = String(text || '').trim().slice(0, 280);
    if (!clean) return ack && ack({ ok: false, error: 'မှတ်ချက်ရေးထည့်ပါ။' });
    const ban = getActiveBan(userId);
    if (ban) return ack && ack({ ok: false, error: 'အကောင့်ပိတ်ထားပါသည်။', ban });
    if (containsAbuse(clean)) return ack && ack({ ok: false, error: 'မသင့်လျော်သော စကားလုံးများ ပို့ခွင့်မပြုပါ။' });
    const c = { id: `c-${Date.now()}-${Math.floor(Math.random() * 999)}`, channel, userId: userId || `G-${socket.id.slice(0, 5)}`, userName: String(userName || 'Viewer').trim().slice(0, 30), avatar: avatar || '/assets/images/tivo-logo.png', replyTo: String(replyTo || '').trim(), isAdmin: false, text: clean, createdAt: new Date().toISOString() };
    if (channel === 'regular') { db.regularComments.push(c); if (db.regularComments.length > 250) db.regularComments = db.regularComments.slice(-250); }
    else { db.comments.push(c); if (db.comments.length > 250) db.comments = db.comments.slice(-250); }
    saveDB(); io.emit('live:new-comment', c); ack && ack({ ok: true, comment: c });
  });

  socket.on('admin:record-live-start', ({ pin, remoteToken, mimeType, hasAudio = true } = {}, ack) => {
    if (String(pin) !== String(ADMIN_PIN) && !(remoteToken && String(remoteToken).toUpperCase() === String(db.remotePairToken).toUpperCase())) return ack && ack({ ok: false, error: 'Unauthorized' });
    const fname = `match-rec-${Date.now()}.webm`;
    activeRecordLiveStream = { socketId: socket.id, mimeType: mimeType || 'video/webm; codecs="vp8, opus"', hasAudio: Boolean(hasAudio), initChunk: null, fileUrl: `/uploads/${fname}`, fileStream: fs.createWriteStream(path.join(UPLOAD_DIR, fname)), startedMs: Date.now() };
    db.liveMatch.isLive = true; db.liveMatch.recordLiveActive = true; db.liveMatch.recordHasAudio = Boolean(hasAudio); db.liveMatch.updatedAt = new Date().toISOString(); saveDB();
    const safe = { ...db.liveMatch }; delete safe.multistream; delete safe.userReactions;
    io.emit('live:match-updated', safe);
    io.emit('live:record-started', { mimeType: activeRecordLiveStream.mimeType, hasAudio: activeRecordLiveStream.hasAudio });
    notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: db.liveMatch.game, matchTitle: db.liveMatch.matchTitle || 'Admin Direct Live' }, url: '/live.html#tournament' });
    ack && ack({ ok: true, fileUrl: activeRecordLiveStream.fileUrl });
  });

  socket.on('admin:record-live-chunk', ({ chunk } = {}) => {
    if (!activeRecordLiveStream || activeRecordLiveStream.socketId !== socket.id || !chunk) return;
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    if (!activeRecordLiveStream.initChunk) activeRecordLiveStream.initChunk = buf;
    try { activeRecordLiveStream.fileStream?.write(buf); } catch (_) {}
    socket.broadcast.emit('live:record-chunk', { chunk: buf, mimeType: activeRecordLiveStream.mimeType, hasAudio: activeRecordLiveStream.hasAudio });
  });

  socket.on('admin:record-live-stop', ({ saveAsHighlight = false, title = '', summary = '' } = {}, ack) => {
    if (!activeRecordLiveStream || activeRecordLiveStream.socketId !== socket.id) return ack && ack({ ok: true });
    const savedUrl = activeRecordLiveStream.fileUrl;
    const durSec = Math.max(1, Math.round((Date.now() - activeRecordLiveStream.startedMs) / 1000));
    const durFmt = `${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, '0')}`;
    try { activeRecordLiveStream.fileStream?.end(); } catch (_) {}
    activeRecordLiveStream = null;
    db.liveMatch.recordLiveActive = false; db.liveMatch.isLive = false;
    db.liveMatch.lastRecordedClip = { videoUrl: savedUrl, duration: durFmt, game: db.liveMatch.game || 'Esports', suggestedTitle: `${db.liveMatch.matchTitle || 'Match Highlight'} — ${db.liveMatch.teamA.name || 'Team A'} vs ${db.liveMatch.teamB.name || 'Team B'}`, createdAt: new Date().toISOString() };
    let publishedHighlight = null;
    if (saveAsHighlight && savedUrl) {
      publishedHighlight = { id: `hl-${Date.now()}`, type: 'highlight', game: db.liveMatch.game || 'Esports', title: String(title || db.liveMatch.lastRecordedClip.suggestedTitle).trim(), summary: String(summary || `${db.liveMatch.teamA.name} (${db.liveMatch.teamA.score}) vs ${db.liveMatch.teamB.name} (${db.liveMatch.teamB.score})`).trim(), videoUrl: savedUrl, duration: durFmt, isUploadedFile: true, thumbnail: '/assets/images/tivo-logo.png', views: 0, likes: 0, likedBy: [], createdAt: new Date().toISOString() };
      db.highlights.unshift(publishedHighlight);
      io.emit('highlights:updated', publishedHighlight);
      notifyUsersPush({ eventType: 'highlight_published', prefKey: 'live', ctx: { title: publishedHighlight.title, game: publishedHighlight.game }, url: '/live.html#highlights' });
    }
    saveDB();
    const safe = { ...db.liveMatch }; delete safe.multistream; delete safe.userReactions;
    io.emit('live:match-updated', safe);
    io.emit('live:record-stopped', { savedUrl, duration: durFmt, publishedHighlight });
    ack && ack({ ok: true, savedUrl, duration: durFmt, suggestedTitle: db.liveMatch.lastRecordedClip.suggestedTitle, game: db.liveMatch.game || 'MLBB', publishedHighlight });
  });


  // Live Broadcasting is strictly Admin-Only (appears on Tournament Live for users)
  
  // =========================================================================
  // v26.0 MULTI-ROOM LIVE STREAM CHUNKS + DUAL-PHONE WEBRTC STUDIO SIGNALING
  // =========================================================================
  socket.on('live:room-join', ({ roomId } = {}) => {
    if (!roomId) return;
    socket.join(`room:${roomId}`);
    socket.data = socket.data || {};
    socket.data.watchedRoomId = roomId;

    // 1. Real-Time WebRTC HD Broadcast Handshake (Host creates instant peer connection for this viewer!)
    const hostInfo = activeBroadcastHosts.get(roomId);
    if (hostInfo && hostInfo.hostSocketId && hostInfo.hostSocketId !== socket.id) {
      hostInfo.viewers.add(socket.id);
      io.to(hostInfo.hostSocketId).emit('studio:viewer-joined', { roomId, viewerSocketId: socket.id });
    }

    // 2. Fallback MSE stream if active
    const st = activeRoomStreams.get(roomId);
    if (!hostInfo && st && st.initChunk) {
      socket.emit('live:room-started', { roomId, mimeType: st.mimeType, hasAudio: st.hasAudio });
      socket.emit('live:room-chunk', { roomId, chunk: st.initChunk, mimeType: st.mimeType });
    }

    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (rm) {
      const cnt = io.sockets.adapter.rooms.get(`room:${roomId}`)?.size || 1;
      rm.viewers = cnt;
      io.to(`room:${roomId}`).emit('live:room-viewers', { roomId, viewers: cnt });
    }
  });

  socket.on('live:room-leave', ({ roomId } = {}) => {
    const rid = roomId || socket.data?.watchedRoomId;
    if (!rid) return;
    socket.leave(`room:${rid}`);
    const hostInfo = activeBroadcastHosts.get(rid);
    if (hostInfo && hostInfo.viewers.has(socket.id)) {
      hostInfo.viewers.delete(socket.id);
      io.to(hostInfo.hostSocketId).emit('studio:viewer-left', { roomId: rid, viewerSocketId: socket.id });
    }
  });

  // Real-Time WebRTC HD Broadcast Host Registration
  socket.on('studio:broadcast-start', ({ roomId, streamerKey, userToken } = {}, ack) => {
    const cfg = getStudioConfig();
    let actorRole = '', actorUid = '';
    if (streamerKey && (db.streamerKeys || []).some((k) => k.active !== false && String(k.key).toUpperCase() === String(streamerKey).toUpperCase())) {
      if (cfg.accessMode === 'closed') return ack && ack({ ok: false, error: 'TIVO Live Studio ကို ခဏပိတ်ထားပါသည်' });
      actorRole = 'guest';
    } else if (userToken) {
      const sa = getAuthStudioAccount({ headers: { authorization: `Bearer ${userToken}` } });
      if (sa) {
        if (getActiveStudioBan(sa.studioId)) return ack && ack({ ok: false, error: 'သင့် Studio အကောင့်ကို ပိတ်ထားပါသည်' });
        if (sa.permissions?.canGoLive === false) return ack && ack({ ok: false, error: 'သင့် Studio အကောင့်၏ Live လွှင့်ခွင့်ကို ယာယီပိတ်ထားပါသည်' });
        if (cfg.accessMode === 'closed' || cfg.accessMode === 'key_only') return ack && ack({ ok: false, error: 'လက်ရှိတွင် Official Caster Key ရှိသူများသာ လွှင့်နိုင်ပါသည်' });
        actorRole = 'creator'; actorUid = sa.studioId;
      } else {
        const u = getAuthUser({ headers: { authorization: `Bearer ${userToken}` } });
      if (!u || u.banned) return ack && ack({ ok: false, error: 'အကောင့်ဝင်ရောက်မှု မမှန်ကန်ပါ' });
      if (cfg.bannedStreamerIds.includes(u.userId)) return ack && ack({ ok: false, error: 'သင့်အကောင့်၏ Live လွှင့်ခွင့်ကို ယာယီပိတ်ထားပါသည်' });
        if (cfg.accessMode === 'closed' || cfg.accessMode === 'key_only') return ack && ack({ ok: false, error: 'လက်ရှိတွင် Official Caster Key ရှိသူများသာ လွှင့်နိုင်ပါသည်' });
        actorRole = 'user'; actorUid = u.userId;
      }
    }
    if (!actorRole) return ack && ack({ ok: false, error: 'Unauthorized' });

    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm) return ack && ack({ ok: false, error: 'Room not found' });

    const existingViewers = new Set();
    const roomSockets = io.sockets.adapter.rooms.get(`room:${roomId}`);
    if (roomSockets) roomSockets.forEach((sid) => { if (sid !== socket.id) existingViewers.add(sid); });

    activeBroadcastHosts.set(roomId, { hostSocketId: socket.id, viewers: existingViewers, startedAt: Date.now(), lastPingAt: Date.now() });
    socket.data = socket.data || {};
    socket.data.hostedRoomId = roomId;

    const pending = actorRole === 'user' && cfg.accessMode === 'approval' && rm.approvalStatus !== 'approved';
    rm.approvalStatus = pending ? 'pending' : 'approved';
    rm.isLive = !pending;
    rm.webrtcActive = !pending;
    rm.recordLiveActive = false;
    rm.activePlatform = 'webrtc';
    rm.updatedAt = new Date().toISOString();
    saveDB();
    broadcastLiveRooms();

    if (!pending) {
      io.to(`room:${roomId}`).emit('live:webrtc-host-ready', { roomId });
      existingViewers.forEach((viewerSocketId) => socket.emit('studio:viewer-joined', { roomId, viewerSocketId }));
      pushToUserInbox(null, { title: `LIVE — ${rm.title}`, body: `${rm.channelName} • ${rm.game}`, url: `/live.html?room=${rm.id}#tournament`, type: 'live' });
      notifyUsersPush({ eventType: 'live_started', prefKey: 'live', ctx: { game: rm.game, title: rm.title, matchTitle: rm.title }, url: `/live.html?room=${rm.id}#tournament` }).catch(() => {});
    }
    ack && ack({ ok: true, roomId, pending });
  });

  socket.on('studio:broadcast-stop', ({ roomId, removeRoom = true } = {}, ack) => {
    const _stoppingRm = (db.liveRooms || []).find((r) => r.id === (roomId || socket.data?.hostedRoomId));
    if (_stoppingRm && _stoppingRm.ownerUserId && _stoppingRm.ownerUserId !== 'ADMIN') {
      const _ownerSa = (db.studioAccounts || []).find((x) => x.studioId === _stoppingRm.ownerUserId); if (_ownerSa) _ownerSa.completedLives = Number(_ownerSa.completedLives || 0) + 1;
      const _ownerU = (db.users || []).find((x) => x.userId === _stoppingRm.ownerUserId);
      if (_ownerU) {
        _ownerU.liveStats = _ownerU.liveStats || { completedLives: 0 };
        _ownerU.liveStats.completedLives = Number(_ownerU.liveStats.completedLives || 0) + 1;
      }
    }
    const rid = roomId || socket.data?.hostedRoomId;
    if (rid) {
      activeBroadcastHosts.delete(rid);
      if (removeRoom) {
        db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== rid);
      } else {
        const rm = (db.liveRooms || []).find((r) => r.id === rid);
        if (rm) { rm.isLive = false; rm.webrtcActive = false; }
      }
      saveDB();
      broadcastLiveRooms();
      io.to(`room:${rid}`).emit('live:room-ended', { roomId: rid });
    }
    ack && ack({ ok: true });
  });

  // Bidirectional WebRTC SDP/ICE Relay between Broadcast Host and Viewers
  socket.on('live:webrtc-signal', ({ targetSocketId, roomId, signal } = {}) => {
    if (!targetSocketId || !signal) return;
    io.to(targetSocketId).emit('live:webrtc-signal', { fromSocketId: socket.id, roomId, signal });
  });

  socket.on('disconnect', () => {
    const wRoom = socket.data?.watchedRoomId;
    if (wRoom) {
      const hInfo = activeBroadcastHosts.get(wRoom);
      if (hInfo && hInfo.viewers.has(socket.id)) {
        hInfo.viewers.delete(socket.id);
        io.to(hInfo.hostSocketId).emit('studio:viewer-left', { roomId: wRoom, viewerSocketId: socket.id });
      }
    }
    const hRoom = socket.data?.hostedRoomId;
    if (hRoom) {
      const hInfo = activeBroadcastHosts.get(hRoom);
      if (hInfo && hInfo.hostSocketId === socket.id) {
        activeBroadcastHosts.delete(hRoom);
        db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== hRoom);
        saveDB();
        broadcastLiveRooms();
        io.to(`room:${hRoom}`).emit('live:room-ended', { roomId: hRoom });
      }
    }
  });

  socket.on('live:room-comment', ({ roomId, token, pin, streamerKey, text } = {}, ack) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const clean = String(text || '').trim().slice(0, 300);
    if (!rm || !clean) return ack && ack({ ok: false });
    const isAdmin = Boolean(pin && String(pin) === String(ADMIN_PIN));
    const _saCm = token ? getAuthStudioAccount({ headers: { authorization: `Bearer ${token}` } }) : null;
    const u = _saCm ? { userId: _saCm.studioId, name: _saCm.channelName, avatar: _saCm.avatar, studioVerified: _saCm.studioVerified, verified: _saCm.studioVerified } : (token ? getAuthUser({ headers: { authorization: `Bearer ${token}` } }) : null);
    const sk = streamerKey ? (db.streamerKeys || []).find((k) => k.active !== false && String(k.key).toUpperCase() === String(streamerKey).toUpperCase()) : null;
    const isHost = isAdmin || (u && rm.ownerUserId === u.userId) || (sk && rm.ownerUserId === `KEY:${sk.id}`);
    const senderUid = u?.userId || '';
    if (!isHost && senderUid) {
      if ((rm.bannedUserIds || []).includes(senderUid)) return ack && ack({ ok: false, error: 'ဤ Live ခန်းမှ ထုတ်ပယ် (Ban) ခံထားရပါသည်' });
      if ((rm.mutedUserIds || []).includes(senderUid)) return ack && ack({ ok: false, error: 'Host မှ သင့်အား မှတ်ချက်ပိတ် (Mute) ထားပါသည်' });
    }
    const c = {
      id: `rc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      roomId,
      userId: isAdmin ? 'ADMIN' : (u?.userId || (sk ? `KEY:${sk.id}` : 'guest')),
      name: isAdmin ? 'TIVO Official' : (u?.name || sk?.channelName || 'Viewer'),
      avatar: isAdmin ? '/assets/images/tivo-logo.png?v=450' : (u?.avatar || '/assets/images/tivo-logo.png?v=450'),
      isOfficial: isAdmin,
      isHost: Boolean(isHost),
      isVerified: isAdmin || Boolean(u?.verified || u?.userVerified || u?.studioVerified),
      isStudioVerified: isAdmin || Boolean(u?.studioVerified),
      isUserVerified: Boolean(u?.userVerified || (u?.verified && !u?.studioVerified)),
      text: clean,
      createdAt: new Date().toISOString(),
    };
    rm.comments = Array.isArray(rm.comments) ? rm.comments : [];
    rm.comments.push(c);
    if (rm.comments.length > 200) rm.comments = rm.comments.slice(-200);
    saveDB();
    io.to(`room:${roomId}`).emit('live:room-new-comment', c);
    ack && ack({ ok: true, comment: c });
  });

  socket.on('live:room-pin-comment', ({ roomId, commentId, pin, token, streamerKey } = {}, ack) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm) return ack && ack({ ok: false });
    const isAdmin = Boolean(pin && String(pin) === String(ADMIN_PIN));
    const _saCm = token ? getAuthStudioAccount({ headers: { authorization: `Bearer ${token}` } }) : null;
    const u = _saCm ? { userId: _saCm.studioId, name: _saCm.channelName, avatar: _saCm.avatar, studioVerified: _saCm.studioVerified, verified: _saCm.studioVerified } : (token ? getAuthUser({ headers: { authorization: `Bearer ${token}` } }) : null);
    const sk = streamerKey ? (db.streamerKeys || []).find((k) => k.active !== false && String(k.key).toUpperCase() === String(streamerKey).toUpperCase()) : null;
    const allowed = isAdmin || (u && rm.ownerUserId === u.userId) || (sk && rm.ownerUserId === `KEY:${sk.id}`);
    if (!allowed) return ack && ack({ ok: false, error: 'Unauthorized' });
    rm.pinnedComment = commentId ? ((rm.comments || []).find((x) => x.id === commentId) || null) : null;
    saveDB();
    io.to(`room:${roomId}`).emit('live:room-pinned', { roomId, pinnedComment: rm.pinnedComment });
    ack && ack({ ok: true, pinnedComment: rm.pinnedComment });
  });

  
  socket.on('live:room-mod', ({ roomId, targetUserId, targetName, action, token, pin, streamerKey } = {}, ack) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const tid = String(targetUserId || '').trim();
    if (!rm || !tid) return ack && ack({ ok: false, error: 'Invalid target' });
    const isAdmin = Boolean(pin && String(pin) === String(ADMIN_PIN));
    const sa = token ? getAuthStudioAccount({ headers: { authorization: `Bearer ${token}` } }) : null;
    const u = sa ? { userId: sa.studioId } : (token ? getAuthUser({ headers: { authorization: `Bearer ${token}` } }) : null);
    const sk = streamerKey ? (db.streamerKeys || []).find((k) => k.active !== false && String(k.key).toUpperCase() === String(streamerKey).toUpperCase()) : null;
    const isHost = isAdmin || (u && rm.ownerUserId === u.userId) || (sk && rm.ownerUserId === `KEY:${sk.id}`);
    if (!isHost) return ack && ack({ ok: false, error: 'Host ခွင့်ပြုချက် လိုအပ်ပါသည်' });
    rm.mutedUserIds = Array.isArray(rm.mutedUserIds) ? rm.mutedUserIds : [];
    rm.bannedUserIds = Array.isArray(rm.bannedUserIds) ? rm.bannedUserIds : [];
    if (action === 'mute' && !rm.mutedUserIds.includes(tid)) rm.mutedUserIds.push(tid);
    if (action === 'unmute') rm.mutedUserIds = rm.mutedUserIds.filter((x) => x !== tid);
    if (action === 'ban' || action === 'kick') {
      if (!rm.bannedUserIds.includes(tid)) rm.bannedUserIds.push(tid);
      io.to(`room:${roomId}`).emit('live:viewer-kicked', { roomId, targetUserId: tid, reason: action === 'ban' ? 'Host မှ ဤ Live ခန်းမှ Ban လိုက်ပါသည်' : 'Host မှ ဤ Live ခန်းမှ ထုတ်လိုက်ပါသည်' });
    }
    if (action === 'unban') rm.bannedUserIds = rm.bannedUserIds.filter((x) => x !== tid);
    saveDB();
    io.to(`room:${roomId}`).emit('live:room-mod-updated', { roomId, mutedUserIds: rm.mutedUserIds, bannedUserIds: rm.bannedUserIds });
    addLog('INFO', `Live Mod [${action}] target=${tid} (${targetName || ''}) in room=${roomId}`);
    if (ack) ack({ ok: true, mutedUserIds: rm.mutedUserIds, bannedUserIds: rm.bannedUserIds });
  });

  socket.on('live:room-delete-comment', ({ roomId, commentId, pin, token, streamerKey } = {}, ack) => {
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm || !commentId) return ack && ack({ ok: false });
    const isAdmin = Boolean(pin && String(pin) === String(ADMIN_PIN));
    const _saCm = token ? getAuthStudioAccount({ headers: { authorization: `Bearer ${token}` } }) : null;
    const u = _saCm ? { userId: _saCm.studioId, name: _saCm.channelName, avatar: _saCm.avatar, studioVerified: _saCm.studioVerified, verified: _saCm.studioVerified } : (token ? getAuthUser({ headers: { authorization: `Bearer ${token}` } }) : null);
    const sk = streamerKey ? (db.streamerKeys || []).find((k) => k.active !== false && String(k.key).toUpperCase() === String(streamerKey).toUpperCase()) : null;
    const allowed = isAdmin || (u && rm.ownerUserId === u.userId) || (sk && rm.ownerUserId === `KEY:${sk.id}`);
    if (!allowed) return ack && ack({ ok: false, error: 'Unauthorized' });
    rm.comments = (rm.comments || []).filter((x) => x.id !== commentId);
    if (rm.pinnedComment && rm.pinnedComment.id === commentId) rm.pinnedComment = null;
    saveDB();
    io.to(`room:${roomId}`).emit('live:room-comment-deleted', { roomId, commentId, pinnedComment: rm.pinnedComment });
    ack && ack({ ok: true });
  });

  socket.on('live:room-react', ({ roomId, token, type = 'like' } = {}) => {
    const _saCm = token ? getAuthStudioAccount({ headers: { authorization: `Bearer ${token}` } }) : null;
    const u = _saCm ? { userId: _saCm.studioId, name: _saCm.channelName, avatar: _saCm.avatar, studioVerified: _saCm.studioVerified, verified: _saCm.studioVerified } : (token ? getAuthUser({ headers: { authorization: `Bearer ${token}` } }) : null);
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm || !VALID_REACTIONS.includes(type)) return;
    rm.userReactions = rm.userReactions || {};
    const key = u?.userId || socket.id;
    rm.userReactions[key] = rm.userReactions[key] === type ? null : type;
    if (!rm.userReactions[key]) delete rm.userReactions[key];
    const sum = computeReactionSummary(rm);
    saveDB();
    io.to(`room:${roomId}`).emit('live:room-reactions', { roomId, ...sum, trigger: type });
  });

  socket.on('studio:stream-start', ({ roomId, pin, streamerKey, mimeType, hasAudio = true } = {}, ack) => {
    const okAdmin = String(pin || '') === String(ADMIN_PIN);
    const okGuest = Boolean(streamerKey && (db.streamerKeys || []).some((k) => k.active !== false && String(k.key).toUpperCase() === String(streamerKey).toUpperCase()));
    if (!okAdmin && !okGuest) return ack && ack({ ok: false, error: 'Unauthorized' });
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    if (!rm) return ack && ack({ ok: false, error: 'Room not found' });
    const fname = `studio-${roomId}-${Date.now()}.webm`;
    activeRoomStreams.set(roomId, {
      socketId: socket.id,
      mimeType: mimeType || 'video/webm; codecs="vp8, opus"',
      hasAudio: Boolean(hasAudio),
      initChunk: null,
      fileUrl: `/uploads/${fname}`,
      fileStream: fs.createWriteStream(path.join(UPLOAD_DIR, fname)),
      startedMs: Date.now(),
    });
    rm.isLive = true;
    rm.recordLiveActive = true;
    rm.recordHasAudio = Boolean(hasAudio);
    rm.activePlatform = 'studio';
    rm.updatedAt = new Date().toISOString();
    saveDB();
    broadcastLiveRooms();
    io.to(`room:${roomId}`).emit('live:room-started', { roomId, mimeType: activeRoomStreams.get(roomId).mimeType, hasAudio: Boolean(hasAudio) });
    ack && ack({ ok: true, fileUrl: `/uploads/${fname}` });
  });

  socket.on('studio:stream-chunk', ({ roomId, chunk } = {}) => {
    const st = activeRoomStreams.get(roomId);
    if (!st || st.socketId !== socket.id || !chunk) return;
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    if (!st.initChunk) st.initChunk = buf;
    try { st.fileStream?.write(buf); } catch (_) {}
    socket.to(`room:${roomId}`).emit('live:room-chunk', { roomId, chunk: buf, mimeType: st.mimeType });
  });

  socket.on('studio:stream-stop', ({ roomId, removeRoom = false } = {}, ack) => {
    const st = activeRoomStreams.get(roomId);
    let savedUrl = '', durSec = 0;
    if (st && st.socketId === socket.id) {
      savedUrl = st.fileUrl;
      durSec = Math.max(1, Math.round((Date.now() - st.startedMs) / 1000));
      try { st.fileStream?.end(); } catch (_) {}
      activeRoomStreams.delete(roomId);
    }
    if (removeRoom) {
      db.liveRooms = (db.liveRooms || []).filter((r) => r.id !== roomId);
    } else {
      const rm = (db.liveRooms || []).find((r) => r.id === roomId);
      if (rm) { rm.isLive = false; rm.recordLiveActive = false; }
    }
    saveDB();
    broadcastLiveRooms();
    io.to(`room:${roomId}`).emit('live:room-ended', { roomId, savedUrl });
    const mm = String(Math.floor(durSec / 60)).padStart(2, '0');
    const ss = String(durSec % 60).padStart(2, '0');
    ack && ack({ ok: true, savedUrl, duration: `${mm}:${ss}` });
  });

  // Dual-Phone WebRTC Signaling (Phone 1 Main Studio <-> Phone 2 Wireless Caster/Match Camera)
  socket.on('studio:pair-host', ({ pairCode } = {}, ack) => {
    const code = String(pairCode || Math.floor(100000 + Math.random() * 900000)).trim();
    studioPairRooms.set(code, { hostSocketId: socket.id, camSocketIds: new Set(), createdAt: Date.now() });
    socket.join(`pair:${code}`);
    ack && ack({ ok: true, pairCode: code });
  });

  socket.on('studio:pair-join', ({ pairCode, label = 'Phone 2 Cam' } = {}, ack) => {
    const code = String(pairCode || '').trim();
    const pr = studioPairRooms.get(code);
    if (!pr) return ack && ack({ ok: false, error: 'Pair Code မတွေ့ပါ — Phone 1 Studio ဖွင့်ထားကြောင်း စစ်ပါ' });
    pr.camSocketIds.add(socket.id);
    socket.join(`pair:${code}`);
    io.to(pr.hostSocketId).emit('studio:pair-guest-joined', { pairCode: code, guestSocketId: socket.id, label });
    ack && ack({ ok: true, hostSocketId: pr.hostSocketId });
  });

  socket.on('studio:webrtc-signal', ({ targetSocketId, pairCode, signal } = {}) => {
    if (!targetSocketId || !signal) return;
    io.to(targetSocketId).emit('studio:webrtc-signal', { fromSocketId: socket.id, pairCode, signal });
  });

  socket.on('user:record-live-start', (_payload, ack) => {
    ack && ack({ ok: false, error: 'တိုက်ရိုက် Live ထုတ်လွှင့်မှုကို TIVO Official Admin မှသာ လွှင့်ခွင့်ရှိပါသည်။' });
  });

  socket.on('disconnect', () => {
    if (liveViewerSockets.has(socket.id)) { liveViewerSockets.delete(socket.id); io.emit('live:viewers', liveViewerSockets.size); }
    if (activeRecordLiveStream && activeRecordLiveStream.socketId === socket.id) {
      const savedUrl = activeRecordLiveStream.fileUrl;
      const durSec = Math.max(1, Math.round((Date.now() - activeRecordLiveStream.startedMs) / 1000));
      const durFmt = `${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, '0')}`;
      try { activeRecordLiveStream.fileStream?.end(); } catch (_) {}
      const wasReg = activeRecordLiveStream.channel === 'regular'; activeRecordLiveStream = null; if (wasReg) { db.regularLive.recordLiveActive = false; db.regularLive.isLive = false; const sr = { ...db.regularLive }; delete sr.userReactions; io.emit('regular-live:updated', sr); } else { db.liveMatch.recordLiveActive = false; db.liveMatch.isLive = false; }
      db.liveMatch.lastRecordedClip = { videoUrl: savedUrl, duration: durFmt, game: db.liveMatch.game || 'Esports', suggestedTitle: db.liveMatch.matchTitle || 'Match Replay', createdAt: new Date().toISOString() };
      saveDB();
      const safe = { ...db.liveMatch }; delete safe.multistream; delete safe.userReactions;
      io.emit('live:match-updated', safe); io.emit('live:record-stopped', { savedUrl, duration: durFmt });
    }
  });
});

app.get('/wallet', (req, res) => res.sendFile(path.join(__dirname, 'public', 'wallet.html')));
app.get('/live', (req, res) => res.sendFile(path.join(__dirname, 'public', 'live.html')));
app.get('/arena', (req, res) => res.sendFile(path.join(__dirname, 'public', 'arena.html')));
app.get('/tournaments', (req, res) => res.redirect('/arena.html#tournaments'));
app.get('/wagers', (req, res) => res.redirect('/arena.html#wagers'));
app.get('/highlights', (req, res) => res.redirect('/live.html#highlights'));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/support', (req, res) => res.sendFile(path.join(__dirname, 'public', 'support.html')));
app.get('/auth', (req, res) => res.sendFile(path.join(__dirname, 'public', 'auth.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));












v52Engine.mountV52Routes(app, io, {
  requireAdmin: typeof requireAdmin === 'function' ? requireAdmin : undefined,
  getDb: () => (typeof db !== 'undefined' ? db : {}),
  saveDB: () => (typeof saveDB === 'function' ? saveDB() : null),
  getAuthUser: (req) => (typeof getAuthUser === 'function' ? getAuthUser(req) : null),
  getAuthStudioAccount: (req) => (typeof getAuthStudioAccount === 'function' ? getAuthStudioAccount(req) : null),
});

server.listen(PORT, () => {
  console.log(`TIVO SHOP v${APP_VERSION} running on port ${PORT} (storage: ${dbStore.getStorageMode()})`);
  const m = loadManifest();
  if (m.syncTag !== 'v17.1' || (m.mlbbHeroCount || 0) < 100) {
    syncAllOfficialAssets().then(() => {
      cachedManifest = loadManifest();
      cachedManifestAt = Date.now();
      io.emit('assets:updated', cachedManifest);
    }).catch(() => {});
  }
});
