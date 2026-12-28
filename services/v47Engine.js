'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'v47-state.json');
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');

const DEFAULT_GIFTS = [
  { id: 'heart_free', name: 'Heart Burst', labelMy: 'အသဲစတစ်ကာ (အခမဲ့)', labelEn: 'Heart Burst (Free)', priceMmk: 0, durationSec: 4, tier: 'free', color: '#FB7185', active: true },
  { id: 'thumb_pro', name: 'Super Like', labelMy: 'လက်မ Super Like', labelEn: 'Super Like', priceMmk: 100, durationSec: 5, tier: 'basic', color: '#38BDF8', active: true },
  { id: 'rose', name: 'Rose', labelMy: 'နှင်းဆီပန်း', labelEn: 'Rose', priceMmk: 200, durationSec: 5, tier: 'basic', color: '#F43F5E', active: true },
  { id: 'fire_heart', name: 'Fire Heart', labelMy: 'မီးတောက်အသဲ', labelEn: 'Fire Heart', priceMmk: 500, durationSec: 7, tier: 'silver', color: '#F97316', active: true },
  { id: 'diamond_star', name: 'Diamond Star', labelMy: 'စိန်ကြယ်စင်', labelEn: 'Diamond Star', priceMmk: 2000, durationSec: 9, tier: 'gold', color: '#38BDF8', active: true },
  { id: 'golden_crown', name: 'Golden Crown', labelMy: 'ရွှေသရဖူ', labelEn: 'Golden Crown', priceMmk: 5000, durationSec: 12, tier: 'epic', color: '#FACC15', active: true },
  { id: 'dragon_trophy', name: 'Dragon Trophy', labelMy: 'နဂါးဆုဖလား', labelEn: 'Dragon Trophy', priceMmk: 10000, durationSec: 16, tier: 'legend', color: '#A855F7', active: true },
];

const DEFAULT_GAME_GIFTS = [
  { id: 'gg-ml-86', game: 'MLBB', title: '86 Diamonds', priceMmk: 5200, durationSec: 10, color: '#38BDF8', active: true },
  { id: 'gg-ml-172', game: 'MLBB', title: '172 Diamonds', priceMmk: 10300, durationSec: 13, color: '#38BDF8', active: true },
  { id: 'gg-ml-wkp', game: 'MLBB', title: 'Weekly Diamond Pass', priceMmk: 6200, durationSec: 11, color: '#60A5FA', active: true },
  { id: 'gg-pg-60', game: 'PUBG', title: '60 UC', priceMmk: 3600, durationSec: 9, color: '#F59E0B', active: true },
  { id: 'gg-pg-325', game: 'PUBG', title: '325 UC', priceMmk: 17900, durationSec: 15, color: '#F59E0B', active: true },
  { id: 'gg-ff-100', game: 'Free Fire', title: '100 Diamonds', priceMmk: 3400, durationSec: 9, color: '#F97316', active: true },
];

const SEASONAL_THEMES = {
  newyear:     { id: 'newyear',     nameMy: 'နှစ်သစ်ကူး အထူးဒီဇိုင်း',      nameEn: 'New Year Gold',          accent: '#FACC15', accent2: '#3B82F6', glow: 'rgba(250,204,21,0.34)', badge: 'NEW YEAR' },
  union_love:  { id: 'union_love',  nameMy: 'ဖေဖော်ဝါရီ အထူးဒီဇိုင်း',       nameEn: 'February Rose & Indigo', accent: '#FB7185', accent2: '#6366F1', glow: 'rgba(251,113,133,0.32)', badge: 'FEB SPECIAL' },
  spring_gold: { id: 'spring_gold', nameMy: 'တပေါင်း/နွေဦး ရွှေရောင်',        nameEn: 'Golden Spring',          accent: '#F59E0B', accent2: '#EA580C', glow: 'rgba(245,158,11,0.32)', badge: 'SPRING' },
  thingyan:    { id: 'thingyan',    nameMy: 'သင်္ကြန် ရေသဘင် အထူးဒီဇိုင်း',   nameEn: 'Thingyan Water Fest',    accent: '#06B6D4', accent2: '#FACC15', glow: 'rgba(6,182,212,0.38)',   badge: 'THINGYAN' },
  kason:       { id: 'kason',       nameMy: 'ကဆုန်လပြည့် စိမ်းလန်းဒီဇိုင်း',  nameEn: 'Kason Emerald',          accent: '#10B981', accent2: '#0EA5E9', glow: 'rgba(16,185,129,0.32)',  badge: 'KASON' },
  monsoon:     { id: 'monsoon',     nameMy: 'မိုးရာသီ နီလာရောင်',            nameEn: 'Monsoon Sapphire',       accent: '#38BDF8', accent2: '#2563EB', glow: 'rgba(56,189,248,0.34)',  badge: 'MONSOON' },
  waso:        { id: 'waso',        nameMy: 'ဝါဆိုလ ခရမ်းရောင်ဒီဇိုင်း',      nameEn: 'Waso Royal Violet',      accent: '#A855F7', accent2: '#3B82F6', glow: 'rgba(168,85,247,0.34)',  badge: 'WASO' },
  harvest:     { id: 'harvest',     nameMy: 'တော်သလင်း မြစိမ်းရောင်',        nameEn: 'Jade Season',            accent: '#14B8A6', accent2: '#2563EB', glow: 'rgba(20,184,166,0.32)',  badge: 'AUTUMN' },
  thadingyut:  { id: 'thadingyut',  nameMy: 'သီတင်းကျွတ် မီးထွန်းပွဲတော်',    nameEn: 'Thadingyut Lights',      accent: '#F59E0B', accent2: '#E11D48', glow: 'rgba(245,158,11,0.38)',  badge: 'THADINGYUT' },
  tazaungdaing:{ id: 'tazaungdaing',nameMy: 'တန်ဆောင်တိုင် မီးပုံးပျံပွဲ',     nameEn: 'Tazaungdaing Lantern',   accent: '#F97316', accent2: '#A855F7', glow: 'rgba(249,115,22,0.36)',  badge: 'LANTERN FEST' },
  christmas:   { id: 'christmas',   nameMy: 'ခရစ္စမတ်နှင့် ဆောင်းရာသီ',       nameEn: 'Christmas & Winter',     accent: '#EF4444', accent2: '#10B981', glow: 'rgba(239,68,68,0.36)',   badge: 'CHRISTMAS' },
  winter_pro:  { id: 'winter_pro',  nameMy: 'ဆောင်းရာသီ နှင်းပြာရောင်',       nameEn: 'Winter Frost Blue',      accent: '#38BDF8', accent2: '#1D4ED8', glow: 'rgba(56,189,248,0.34)',  badge: 'WINTER' },
};

function detectActiveTheme(overrideId) {
  if (overrideId && overrideId !== 'auto' && SEASONAL_THEMES[overrideId]) {
    return { ...SEASONAL_THEMES[overrideId], mode: 'manual' };
  }
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  let key = 'winter_pro';
  if ((m === 12 && d >= 28) || (m === 1 && d <= 7)) key = 'newyear';
  else if (m === 12 && d >= 18 && d <= 27) key = 'christmas';
  else if (m === 4 && d >= 10 && d <= 20) key = 'thingyan';
  else if (m === 2 && d >= 10 && d <= 16) key = 'union_love';
  else if (m === 10 && d >= 12 && d <= 28) key = 'thadingyut';
  else if (m === 11 && d >= 10 && d <= 26) key = 'tazaungdaing';
  else {
    const monthMap = { 1: 'winter_pro', 2: 'union_love', 3: 'spring_gold', 4: 'thingyan', 5: 'kason', 6: 'monsoon', 7: 'waso', 8: 'monsoon', 9: 'harvest', 10: 'thadingyut', 11: 'tazaungdaing', 12: 'winter_pro' };
    key = monthMap[m] || 'winter_pro';
  }
  return { ...SEASONAL_THEMES[key], mode: 'auto', month: m, day: d };
}

const DEFAULT_STATE = () => ({
  version: '47.0.0',
  themeConfig: { override: 'auto', enableSeasonalButtons: true },
  adSettings: {
    enabled: true,
    dailyLimit: 2,
    strictPlatformIsolation: true,
    hideSelfDownloadInNativeApp: true,
  },
  ads: [
    {
      id: 'ad-shop-official', platform: 'shop', surface: 'web', placement: 'interstitial', active: true,
      title: 'TIVO SHOP Official App',
      subtitle: 'ဂိမ်းစိန်၊ UC၊ AI နှင့် Live ကြည့်ရှုမှု အမြန်ဆုံးသုံးရန်',
      promoHeadline: 'TIVO SHOP တရားဝင် Android App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image', mediaUrl: '/assets/images/og-banner.png?v=470', appIconUrl: '/assets/images/tivo-logo.png?v=470',
      appRating: '4.9', appCategory: 'Shopping', appDeveloper: 'TIVO Official', skipSeconds: 5,
      ctaLabel: 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်', ctaUrl: '/',
      fileLabel: 'သွင်းရန် (TIVO SHOP APK)', fileUrl: '/api/app-apk', fileName: 'TIVO-SHOP.apk',
      impressions: 0, clicks: 0, createdAt: new Date().toISOString(),
    },
    {
      id: 'ad-studio-official', platform: 'studio', surface: 'web', placement: 'interstitial', active: true,
      title: 'TIVO STUDIO Official App',
      subtitle: '1080p60 Live၊ Scoreboard နှင့် ဖုန်း ၂ လုံးချိတ် စနစ်',
      promoHeadline: 'TIVO STUDIO တရားဝင် Broadcaster App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image', mediaUrl: '/assets/images/studio-og.png?v=470', appIconUrl: '/assets/images/studio-logo.png?v=470',
      appRating: '4.9', appCategory: 'Video Tools', appDeveloper: 'TIVO STUDIO Official', skipSeconds: 5,
      ctaLabel: 'Live Studio ဖွင့်မည်', ctaUrl: '/studio.html',
      fileLabel: 'သွင်းရန် (TIVO STUDIO APK)', fileUrl: '/api/studio-apk', fileName: 'TIVO-STUDIO.apk',
      impressions: 0, clicks: 0, createdAt: new Date().toISOString(),
    },
  ],
  geoRules: {
    enabled: false, mode: 'blacklist', countries: [], regions: [], blockedIps: [], allowlistIps: [],
    blockMessageMy: 'သင့်ဒေသ/နိုင်ငံမှ ဤဝန်ဆောင်မှုကို ဝင်ရောက်အသုံးပြုခွင့် ယာယီပိတ်ထားပါသည်။',
    blockMessageEn: 'Access from your country or region is restricted by administrator policy.',
  },
  blueMarkConfig: {
    allowFreeApplication: true,
    allowPaidApplication: true,
    paidPriceMmk: 15000,
    freeTrialDays: 30,
    requireSecurityPin: true,
  },
  blueMarkQueue: [],
  verifiedSecurityLocks: {},
  giftCatalog: DEFAULT_GIFTS,
  gameGiftCatalog: DEFAULT_GAME_GIFTS,
  aiVoiceConfig: {
    enabled: true,
    defaultLang: 'my-MM',
    rate: 1.0,
    pitch: 1.0,
    announceGameGifts: true,
    allowViewerVoiceMessage: true,
  },
  withdrawalRules: {
    enabled: true,
    minMmk: 10000,
    maxDailyMmk: 500000,
    feePercent: 5,
    allowTransferToShopWallet: true,
    minTransferMmk: 1000,
  },
  creatorGiftConfigs: {},
  creatorBalances: {},
  creatorBlockedViewers: {},
  giftOrders: [],
  giftLedger: [],
  withdrawals: [],
  reports: [],
  appeals: [],
  adminAlerts: [],
  updatedAt: new Date().toISOString(),
});

let state = null;
const geoCache = new Map();
const ensureDir = (d) => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); };

function loadState() {
  ensureDir(DATA_DIR); ensureDir(UPLOAD_DIR);
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const def = DEFAULT_STATE();
      state = {
        ...def, ...raw,
        themeConfig: { ...def.themeConfig, ...(raw.themeConfig || {}) },
        adSettings: { ...def.adSettings, ...(raw.adSettings || {}) },
        geoRules: { ...def.geoRules, ...(raw.geoRules || {}) },
        blueMarkConfig: { ...def.blueMarkConfig, ...(raw.blueMarkConfig || {}) },
        aiVoiceConfig: { ...def.aiVoiceConfig, ...(raw.aiVoiceConfig || {}) },
        withdrawalRules: { ...def.withdrawalRules, ...(raw.withdrawalRules || {}) },
        ads: Array.isArray(raw.ads) ? raw.ads : def.ads,
        giftCatalog: Array.isArray(raw.giftCatalog) && raw.giftCatalog.length ? raw.giftCatalog : def.giftCatalog,
        gameGiftCatalog: Array.isArray(raw.gameGiftCatalog) && raw.gameGiftCatalog.length ? raw.gameGiftCatalog : def.gameGiftCatalog,
        creatorGiftConfigs: raw.creatorGiftConfigs || {},
        creatorBalances: raw.creatorBalances || {},
        creatorBlockedViewers: raw.creatorBlockedViewers || {},
        verifiedSecurityLocks: raw.verifiedSecurityLocks || {},
        blueMarkQueue: Array.isArray(raw.blueMarkQueue) ? raw.blueMarkQueue : [],
        giftOrders: Array.isArray(raw.giftOrders) ? raw.giftOrders : [],
        giftLedger: Array.isArray(raw.giftLedger) ? raw.giftLedger : [],
        withdrawals: Array.isArray(raw.withdrawals) ? raw.withdrawals : [],
        reports: Array.isArray(raw.reports) ? raw.reports : [],
        appeals: Array.isArray(raw.appeals) ? raw.appeals : [],
        adminAlerts: Array.isArray(raw.adminAlerts) ? raw.adminAlerts : [],
      };
      return state;
    }
  } catch (_) {}
  state = DEFAULT_STATE();
  saveState();
  return state;
}

function saveState() {
  try {
    ensureDir(DATA_DIR);
    state.updatedAt = new Date().toISOString();
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, STATE_FILE);
  } catch (_) {}
}
const getState = () => state || loadState();

function pushAdminAlert(io, { type, severity = 'info', title, detail, refId = '' }) {
  const st = getState();
  const item = { id: `ALR-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`, type, severity, title, detail, refId, read: false, createdAt: new Date().toISOString() };
  st.adminAlerts.unshift(item);
  st.adminAlerts = st.adminAlerts.slice(0, 120);
  saveState();
  if (io) io.emit('admin:v47-alert', item);
  return item;
}

function extractClientIp(reqOrSocket) {
  const hdrs = reqOrSocket?.headers || reqOrSocket?.handshake?.headers || {};
  const xff = String(hdrs['x-forwarded-for'] || hdrs['x-real-ip'] || '').split(',')[0].trim();
  return (xff || String(reqOrSocket?.ip || reqOrSocket?.socket?.remoteAddress || reqOrSocket?.handshake?.address || '').trim()).replace(/^::ffff:/i, '');
}
const isPrivateIp = (ip) => !ip || ip === '127.0.0.1' || ip === '::1' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fc|fd)/i.test(ip);

function ipMatchesRule(ip, rule) {
  const r = String(rule || '').trim();
  if (!ip || !r) return false;
  if (r === ip) return true;
  if (r.includes('/')) {
    const [base, bitsStr] = r.split('/');
    const bits = Number(bitsStr);
    if (!Number.isFinite(bits) || bits < 0 || bits > 32) return false;
    const toNum = (addr) => {
      const ps = addr.split('.').map(Number);
      if (ps.length !== 4 || ps.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
      return (((ps[0] << 24) >>> 0) + (ps[1] << 16) + (ps[2] << 8) + ps[3]) >>> 0;
    };
    const a = toNum(ip), b = toNum(base);
    if (a === null || b === null) return false;
    const mask = bits === 0 ? 0 : ((0xFFFFFFFF << (32 - bits)) >>> 0);
    return (a & mask) === (b & mask);
  }
  return ip.startsWith(r);
}

async function resolveGeo(reqOrSocket) {
  const hdrs = reqOrSocket?.headers || reqOrSocket?.handshake?.headers || {};
  const ip = extractClientIp(reqOrSocket);
  const hdrCountry = String(hdrs['cf-ipcountry'] || hdrs['x-vercel-ip-country'] || hdrs['x-appengine-country'] || hdrs['x-geo-country'] || '').trim().toUpperCase();
  const hdrRegion = String(hdrs['x-vercel-ip-country-region'] || hdrs['x-appengine-region'] || hdrs['x-geo-region'] || '').trim();
  if (hdrCountry && hdrCountry !== 'XX' && hdrCountry !== 'T1') return { ip, country: hdrCountry, region: hdrRegion, source: 'header' };
  if (!ip || isPrivateIp(ip)) return { ip, country: '', region: '', source: 'local' };
  const hit = geoCache.get(ip);
  if (hit && Date.now() - hit.ts < 6 * 60 * 60 * 1000) return hit.data;
  try {
    const ctrl = new AbortController();
    const tmr = setTimeout(() => ctrl.abort(), 1400);
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code,region,city`, { signal: ctrl.signal });
    clearTimeout(tmr);
    if (resp.ok) {
      const j = await resp.json();
      if (j && j.success !== false) {
        const data = { ip, country: String(j.country_code || '').toUpperCase(), region: [j.region, j.city].filter(Boolean).join(', '), source: 'ipwho.is' };
        geoCache.set(ip, { ts: Date.now(), data });
        if (geoCache.size > 2000) geoCache.delete(geoCache.keys().next().value);
        return data;
      }
    }
  } catch (_) {}
  return { ip, country: '', region: '', source: 'unknown' };
}

function evaluateGeoRules({ ip, country, region }, rules) {
  if (!rules || !rules.enabled) return { blocked: false, reason: 'Geo-block disabled' };
  if (ip && (rules.allowlistIps || []).some((r) => ipMatchesRule(ip, r))) return { blocked: false, reason: 'IP in allowlist' };
  if (ip && (rules.blockedIps || []).some((r) => ipMatchesRule(ip, r))) return { blocked: true, reason: `IP blocked (${ip})` };
  const c = String(country || '').trim().toUpperCase();
  const rText = String(region || '').trim().toLowerCase();
  const countries = (rules.countries || []).map((x) => String(x || '').trim().toUpperCase()).filter(Boolean);
  const regions = (rules.regions || []).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);
  const countryMatch = Boolean(c && countries.includes(c));
  const regionMatch = Boolean(rText && regions.some((rg) => rText.includes(rg)));
  if (rules.mode === 'whitelist') {
    if (!c && !countries.length) return { blocked: false, reason: 'No whitelist countries' };
    if (countryMatch || regionMatch) return { blocked: false, reason: 'Matched whitelist' };
    return { blocked: true, reason: c ? `Country ${c} not in whitelist` : 'Unknown country blocked' };
  }
  if (countryMatch) return { blocked: true, reason: `Country blocked (${c})` };
  if (regionMatch) return { blocked: true, reason: `Region blocked (${region})` };
  return { blocked: false, reason: 'Allowed' };
}

function isGeoExemptPath(pathname) {
  const p = String(pathname || '').toLowerCase();
  return p === '/admin' || p === '/admin.html' || p.startsWith('/api/admin') || p.startsWith('/api/v47/admin') || p.startsWith('/css/admin') || p.startsWith('/js/admin') || p.startsWith('/js/tivo-v47-admin') || p.startsWith('/assets/') || p === '/favicon.ico';
}

function geoBlockMiddleware() {
  return async (req, res, next) => {
    try {
      const rules = getState().geoRules;
      if (!rules || !rules.enabled || isGeoExemptPath(req.path)) return next();
      const geo = await resolveGeo(req);
      const verdict = evaluateGeoRules(geo, rules);
      if (!verdict.blocked) return next();
      const msgMy = rules.blockMessageMy || 'သင့်ဒေသ/နိုင်ငံမှ ဝင်ရောက်ခွင့် ပိတ်ထားပါသည်။';
      const msgEn = rules.blockMessageEn || 'Access restricted in your region.';
      if (req.path.startsWith('/api/')) return res.status(451).json({ ok: false, geoBlocked: true, country: geo.country, region: geo.region, reason: verdict.reason, error: `${msgMy} (${msgEn})` });
      return res.status(451).send(`<!DOCTYPE html><html lang="my"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Access Restricted</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#060A14;color:#F8FAFC;font-family:system-ui,'Noto Sans Myanmar',sans-serif;padding:20px;text-align:center}.card{max-width:440px;width:100%;background:#0F172A;border:1px solid rgba(244,63,94,.45);border-radius:18px;padding:28px}.code{display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(244,63,94,.16);color:#FB7185;font-weight:800;font-size:12px;margin-bottom:14px}</style></head><body><div class="card"><div class="code">HTTP 451 • REGIONAL RESTRICTION</div><h2>ဝင်ရောက်ခွင့် ပိတ်ပင်ထားပါသည်</h2><p>${msgMy}</p><p style="color:#94A3B8;font-size:13px;">${msgEn}</p><div style="margin-top:14px;font-size:12px;color:#94A3B8;">Region: ${geo.country || 'N/A'} • ${verdict.reason}</div></div></body></html>`);
    } catch (_) { return next(); }
  };
}

async function checkSocketGeo(socket) {
  const rules = getState().geoRules;
  if (!rules || !rules.enabled) return { blocked: false };
  return evaluateGeoRules(await resolveGeo(socket), rules);
}

function saveBase64Asset(dataUrl, prefix = 'v47', allowedExts = ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'apk', 'pdf', 'zip']) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/i);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 52 * 1024 * 1024) throw new Error('File too large (max 50MB)');
  const map = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'application/vnd.android.package-archive': 'apk', 'application/octet-stream': 'bin', 'application/pdf': 'pdf', 'application/zip': 'zip' };
  const ext = map[mime] || 'bin';
  if (ext !== 'bin' && !allowedExts.includes(ext)) throw new Error(`Unsupported file type: ${mime}`);
  ensureDir(UPLOAD_DIR);
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { url: `/uploads/${name}`, fileName: name, sizeBytes: buf.length };
}

function scanSuspiciousSlips(db, st) {
  const all = [];
  const pushRec = (src, id, userName, amountMmk, bankName, txId, status, slipUrl, createdAt) => {
    all.push({ source: src, id, userName, amountMmk: Number(amountMmk || 0), bankName: bankName || '', txId: String(txId || '').trim(), status: status || 'PENDING', slipUrl: slipUrl || '', createdAt: createdAt || '' });
  };
  (db.deposits || []).forEach((d) => pushRec('Wallet Deposit', d.id, d.userName || d.userId, d.amountMmk, d.bankName, d.txId || d.transactionId, d.status, d.slipUrl, d.createdAt));
  (db.orders || []).filter((o) => o.txId || o.transactionId).forEach((o) => pushRec('Store Order', o.id, o.userName || o.userId, o.priceMmk || o.amountMmk, o.bankName, o.txId || o.transactionId, o.status, o.slipUrl, o.createdAt));
  (st.giftOrders || []).forEach((g) => pushRec('Live Gift Slip', g.id, g.senderName, g.amountMmk, g.bankName, g.txId, g.status, g.slipUrl, g.createdAt));
  (st.blueMarkQueue || []).filter((b) => b.txId).forEach((b) => pushRec('Blue Mark Slip', b.id, b.channelName, b.paidAmountMmk, b.bankName, b.txId, b.status, b.slipUrl, b.createdAt));

  const txCounts = {};
  all.forEach((r) => { const k = r.txId.toLowerCase(); if (k && k.length >= 4) txCounts[k] = (txCounts[k] || 0) + 1; });

  const flagged = [];
  all.forEach((r) => {
    const reasons = [];
    const tk = r.txId.toLowerCase();
    if (tk && txCounts[tk] > 1) reasons.push(`Duplicate TX ID (${txCounts[tk]}x)`);
    if (r.amountMmk >= 200000) reasons.push(`High Amount (${r.amountMmk.toLocaleString()} MMK)`);
    if (r.txId && r.txId.length < 6) reasons.push('Short TX ID (<6 chars)');
    if (r.txId && /^(\d)\1{4,}$/.test(r.txId)) reasons.push('Repeated digits TX');
    if (reasons.length) flagged.push({ ...r, reasons });
  });
  return flagged.slice(0, 80);
}

function computeBlueMarkRisk({ user, handle, socialProofUrl, contactEmail, contactPhone, deviceHash, ip, recentApps }) {
  let score = 0; const signals = [];
  const createdMs = user?.createdAt ? Date.parse(user.createdAt) : 0;
  const ageDays = createdMs ? Math.max(0, Math.floor((Date.now() - createdMs) / 86400000)) : 0;
  if (ageDays < 1) { score += 28; signals.push('New account (<24h)'); }
  else if (ageDays < 7) { score += 14; signals.push(`Young account (${ageDays}d)`); }
  else signals.push(`Account age: ${ageDays}d`);
  if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|instagram\.com|x\.com|twitter\.com|t\.me)\//i.test(String(socialProofUrl || ''))) {
    score += 22; signals.push('External/unrecognized social URL');
  } else signals.push('Verified social platform URL');
  if (!contactEmail || !contactEmail.includes('@')) { score += 16; signals.push('No valid email'); }
  if (!contactPhone || contactPhone.replace(/\D/g, '').length < 7) { score += 10; signals.push('No phone number'); }
  const dupDevice = recentApps.filter((a) => a.deviceHash === deviceHash && Date.now() - Date.parse(a.createdAt) < 7 * 86400000).length;
  if (dupDevice > 0) { score += 24; signals.push(`Repeated device (${dupDevice})`); }
  score = Math.min(100, score);
  return { score, level: score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW', signals, ageDays };
}

function mountV47Routes(app, io, hooks = {}) {
  loadState();
  const {
    requireAdmin = (req, res, next) => res.status(401).json({ ok: false, error: 'Admin auth required' }),
    getDb = () => ({}),
    saveDB = () => {},
    getAuthUser = () => null,
    getAuthStudioAccount = () => null,
  } = hooks;

  // Middleware to monitor original payment/order/support routes and notify Admin in real-time!
  app.use((req, res, next) => {
    if (req.method === 'POST') {
      const p = req.path.toLowerCase();
      if (p.includes('/deposit') || p.includes('/orders') || p.includes('/support') || p.includes('/wagers')) {
        res.on('finish', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            const label = p.includes('deposit') ? 'ငွေဖြည့်စလစ်အသစ်' : p.includes('orders') ? 'အော်ဒါအသစ်' : p.includes('support') ? 'အကူအညီစာအသစ်' : 'ကြေးပွဲအသစ်';
            pushAdminAlert(io, { type: 'shop_activity', severity: 'info', title: label, detail: `${req.path} • IP ${extractClientIp(req)}` });
          }
        });
      }
    }
    next();
  });

  // ---------------- 1. SEASONAL & ICONIC FESTIVAL THEME ----------------
  app.get('/api/v47/theme', (req, res) => {
    const st = getState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, activeTheme: detectActiveTheme(st.themeConfig.override), themeConfig: st.themeConfig, catalog: Object.values(SEASONAL_THEMES) });
  });

  // ---------------- 2. PLATFORM-ISOLATED GOOGLE-STYLE ADS ----------------
  const handleGetAds = (req, res) => {
    const st = getState();
    const platform = req.query.platform === 'studio' ? 'studio' : 'shop';
    const surface = req.query.surface === 'app' ? 'app' : 'web';
    const placement = String(req.query.placement || 'all').toLowerCase();
    let items = [];
    if (st.adSettings.enabled !== false) {
      items = st.ads.filter((a) => {
        if (!a || a.active === false) return false;
        const pOk = a.platform === 'both' || a.platform === platform;
        const sOk = a.surface === 'both' || a.surface === surface;
        const plOk = placement === 'all' || a.placement === 'all' || a.placement === placement;
        if (st.adSettings.hideSelfDownloadInNativeApp && surface === 'app') {
          if (platform === 'shop' && a.fileUrl === '/api/app-apk') return false;
          if (platform === 'studio' && a.fileUrl === '/api/studio-apk') return false;
        }
        if (platform === 'shop' && a.fileUrl === '/api/studio-apk') return false;
        if (platform === 'studio' && a.fileUrl === '/api/app-apk') return false;
        return pOk && sOk && plOk;
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, adSettings: st.adSettings, ads: items });
  };
  app.get('/api/v47/ads', handleGetAds);
  app.get('/api/v46/ads', handleGetAds);

  app.post('/api/v47/ads/:id/track', (req, res) => {
    const ad = getState().ads.find((x) => x.id === req.params.id);
    if (!ad) return res.status(404).json({ ok: false });
    const ev = req.body?.event === 'click' ? 'clicks' : 'impressions';
    ad[ev] = Number(ad[ev] || 0) + 1;
    if ((ad.impressions + ad.clicks) % 3 === 0) saveState();
    res.json({ ok: true });
  });

  // ---------------- 3. LIVE GIFTS (STICKER + CREATOR-GATED DIAMOND/UC) + AI VOICE ----------------
  app.get('/api/v47/gifts/catalog', (req, res) => {
    const st = getState(), db = getDb() || {};
    const roomId = String(req.query.roomId || '').trim();
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const ownerId = rm?.ownerUserId || String(req.query.ownerId || '').trim();
    const creatorCfg = ownerId ? (st.creatorGiftConfigs[ownerId] || null) : null;
    // STRICT RULE: Diamond/UC game gifts ONLY appear if the streamer explicitly configured & enabled their Game ID!
    const gameGiftsEnabled = Boolean(creatorCfg && creatorCfg.acceptGameGifts && creatorCfg.gameId && String(creatorCfg.gameId).trim().length >= 3);
    const banks = [db.paymentMethods, db.banks, db.bankAccounts, db.paymentAccounts, db.settings?.banks].find((x) => Array.isArray(x) && x.length) || [];

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      gifts: st.giftCatalog.filter((g) => g.active !== false),
      gameGiftsEnabled,
      creatorGameTarget: gameGiftsEnabled ? { game: creatorCfg.game, gameId: creatorCfg.gameId, serverId: creatorCfg.serverId || '', channelName: rm?.channelName || '' } : null,
      gameGifts: gameGiftsEnabled ? st.gameGiftCatalog.filter((g) => g.active !== false && (!creatorCfg.game || creatorCfg.game === 'ALL' || g.game.toLowerCase() === creatorCfg.game.toLowerCase())) : [],
      aiVoiceConfig: st.aiVoiceConfig,
      banks: banks.filter((b) => b && b.active !== false).map((b) => ({
        id: b.id || b.name, name: b.name || b.bankName || 'Bank',
        accountName: b.accountName || b.holder || '', accountNumber: b.accountNumber || b.number || b.phone || '',
      })),
    });
  });

  app.get('/api/v47/studio/gift-config', (req, res) => {
    const sa = getAuthStudioAccount(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState();
    const bal = st.creatorBalances[sa.studioId] || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
    const cfg = st.creatorGiftConfigs[sa.studioId] || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const blocked = st.creatorBlockedViewers[sa.studioId] || [];
    const myWd = st.withdrawals.filter((w) => w.studioId === sa.studioId).slice(0, 20);
    res.json({ ok: true, giftConfig: cfg, balance: bal, withdrawalRules: st.withdrawalRules, blockedViewers: blocked, withdrawals: myWd, aiVoiceConfig: st.aiVoiceConfig });
  });

  app.post('/api/v47/studio/gift-config', (req, res) => {
    const sa = getAuthStudioAccount(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), b = req.body || {};
    const gameId = String(b.gameId || '').trim().slice(0, 64);
    const acceptGameGifts = Boolean(b.acceptGameGifts && gameId.length >= 3);
    st.creatorGiftConfigs[sa.studioId] = {
      acceptGameGifts,
      game: String(b.game || 'MLBB').trim().slice(0, 32),
      gameId,
      serverId: String(b.serverId || '').trim().slice(0, 32),
      updatedAt: new Date().toISOString(),
    };
    saveState();
    io.emit('live:creator-gift-config-updated', { ownerUserId: sa.studioId, acceptGameGifts });
    res.json({ ok: true, giftConfig: st.creatorGiftConfigs[sa.studioId] });
  });

  app.post('/api/v47/live/gift', (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ ok: false, error: 'လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ' });
    const st = getState(), db = getDb() || {}, b = req.body || {};
    const roomId = String(b.roomId || '').trim();
    const rm = (db.liveRooms || []).find((r) => r.id === roomId) || { id: roomId || 'general', title: 'TIVO Live', channelName: 'Creator', ownerUserId: '' };

    // Check if blocked by streamer
    if (rm.ownerUserId && (st.creatorBlockedViewers[rm.ownerUserId] || []).some((x) => x.userId === user.userId)) {
      return res.status(403).json({ ok: false, error: 'ဤ Streamer မှ သင့်အား Block ထားပါသည်' });
    }

    const isGameGift = b.giftKind === 'game';
    let item = null, gameTarget = null;
    if (isGameGift) {
      const cCfg = rm.ownerUserId ? st.creatorGiftConfigs[rm.ownerUserId] : null;
      if (!cCfg || !cCfg.acceptGameGifts || !cCfg.gameId) {
        return res.status(400).json({ ok: false, error: 'ဤ Streamer သည် စိန်/UC လက်ဆောင်လက်ခံမှု မဖွင့်ထားပါ' });
      }
      item = st.gameGiftCatalog.find((g) => g.id === String(b.giftId || '') && g.active !== false);
      if (!item) return res.status(404).json({ ok: false, error: 'Diamond/UC Package မတွေ့ပါ' });
      gameTarget = { game: cCfg.game, gameId: cCfg.gameId, serverId: cCfg.serverId || '' };
    } else {
      item = st.giftCatalog.find((g) => g.id === String(b.giftId || 'heart_free') && g.active !== false);
      if (!item) return res.status(404).json({ ok: false, error: 'Gift not found' });
    }

    const cost = Number(item.priceMmk || 0);
    const durationSec = Math.max(3, Math.min(30, Number(item.durationSec || (cost >= 10000 ? 16 : cost >= 5000 ? 12 : cost >= 2000 ? 9 : 5))));
    const message = String(b.message || '').trim().slice(0, 140);
    const paymentMethod = b.paymentMethod === 'bank' ? 'bank' : 'wallet';
    const giftName = isGameGift ? `${item.game} ${item.title}` : item.name;
    const giftLabel = isGameGift ? `${item.game} ${item.title}` : (item.labelMy || item.name);

    const creditCreator = (ownerId, amt) => {
      if (!ownerId || amt <= 0) return;
      const cur = st.creatorBalances[ownerId] || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
      cur.availableMmk += amt; cur.totalEarnedMmk += amt;
      st.creatorBalances[ownerId] = cur;
      const sa = (db.studioAccounts || []).find((a) => a.studioId === ownerId);
      if (sa) { sa.giftEarningsMmk = cur.totalEarnedMmk; saveDB(); }
    };

    if (cost === 0 || paymentMethod === 'wallet') {
      if (cost > 0) {
        const bal = Number(user.walletBalanceMmk || 0);
        if (bal < cost) return res.status(400).json({ ok: false, error: `TIVO Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${bal.toLocaleString()} MMK)` });
        user.walletBalanceMmk = bal - cost;
        user.walletHistory = Array.isArray(user.walletHistory) ? user.walletHistory : [];
        user.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: cost, balanceAfter: user.walletBalanceMmk, note: `Live Gift: ${giftName} → ${rm.channelName}`, createdAt: new Date().toISOString() });
        saveDB();
        if (!isGameGift) creditCreator(rm.ownerUserId, cost);
      }
      const ev = {
        id: `GFT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        roomId: rm.id, ownerUserId: rm.ownerUserId,
        senderId: user.userId, senderName: user.name || 'Viewer', senderAvatar: user.avatar || '/assets/images/tivo-logo.png?v=470',
        giftKind: isGameGift ? 'game' : 'sticker', giftId: item.id, giftName, giftLabel,
        amountMmk: cost, durationSec, color: item.color || '#FACC15',
        paymentMethod: cost === 0 ? 'free' : 'wallet',
        gameTarget, message, createdAt: new Date().toISOString(),
      };
      st.giftLedger.unshift(ev); st.giftLedger = st.giftLedger.slice(0, 400); saveState();
      if (isGameGift) {
        pushAdminAlert(io, { type: 'game_gift', severity: 'warn', title: `စိန်/UC လက်ဆောင် (${giftName})`, detail: `${user.name} → ${rm.channelName} (ID: ${gameTarget.gameId}${gameTarget.serverId ? ' / ' + gameTarget.serverId : ''})`, refId: ev.id });
      }
      io.to(`room:${rm.id}`).emit('live:room-gift', ev);
      io.emit(`studio:room-gift:${rm.ownerUserId}`, ev);
      return res.json({ ok: true, mode: 'instant', gift: ev, walletBalanceMmk: Number(user.walletBalanceMmk || 0) });
    }

    const txId = String(b.txId || '').trim().slice(0, 80);
    if (txId.length < 4) return res.status(400).json({ ok: false, error: 'ငွေလွှဲ Transaction ID ထည့်ပေးပါ' });
    let slipUrl = '';
    if (b.slipBase64) {
      try { const sv = saveBase64Asset(b.slipBase64, 'gslip', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; }
      catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
    }
    const order = {
      id: `GORD-${Date.now()}`, status: 'PENDING', roomId: rm.id, roomTitle: rm.title, ownerUserId: rm.ownerUserId, channelName: rm.channelName,
      senderId: user.userId, senderName: user.name || 'Viewer', senderAvatar: user.avatar || '/assets/images/tivo-logo.png?v=470',
      giftKind: isGameGift ? 'game' : 'sticker', giftId: item.id, giftName, giftLabel,
      amountMmk: cost, durationSec, color: item.color || '#FACC15', gameTarget, message,
      bankName: String(b.bankName || 'KBZPay').slice(0, 48), txId, slipUrl, createdAt: new Date().toISOString(),
    };
    st.giftOrders.unshift(order); st.giftOrders = st.giftOrders.slice(0, 250); saveState();
    pushAdminAlert(io, { type: 'gift_slip', severity: 'warn', title: `Live Gift ဘဏ်စလစ် (${cost.toLocaleString()} MMK)`, detail: `${user.name} → ${giftName} • TX: ${txId}`, refId: order.id });
    return res.json({ ok: true, mode: 'pending_bank', order, message: 'ဘဏ်ငွေလွှဲ လက်ဆောင်တင်သွင်းပြီးပါပြီ — Admin အတည်ပြုပြီးသည်နှင့် Live စခရင်ပေါ် တိုက်ရိုက်ပေါ်ပါမည်။' });
  });

  // ---------------- 4. CREATOR EARNINGS -> TIVO SHOP WALLET OR BANK CASHOUT ----------------
  app.post('/api/v47/studio/withdraw', (req, res) => {
    const sa = getAuthStudioAccount(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), db = getDb() || {}, b = req.body || {};
    const rules = st.withdrawalRules || { enabled: true, minMmk: 10000, maxDailyMmk: 500000, feePercent: 5, allowTransferToShopWallet: true, minTransferMmk: 1000 };
    if (!rules.enabled) return res.status(403).json({ ok: false, error: 'ငွေထုတ်ယူမှုစနစ် ယာယီပိတ်ထားပါသည်' });

    const bal = st.creatorBalances[sa.studioId] || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
    const amountMmk = Math.floor(Number(b.amountMmk || 0));
    const mode = b.mode === 'shop_wallet' ? 'shop_wallet' : 'bank';

    if (amountMmk <= 0 || amountMmk > bal.availableMmk) {
      return res.status(400).json({ ok: false, error: `လက်ကျန် Gift ငွေ မလုံလောက်ပါ (လက်ကျန် ${bal.availableMmk.toLocaleString()} MMK)` });
    }

    if (mode === 'shop_wallet') {
      if (!rules.allowTransferToShopWallet) return res.status(403).json({ ok: false, error: 'TIVO SHOP Wallet သို့ ပြောင်းလဲခွင့် ပိတ်ထားပါသည်' });
      const minT = Number(rules.minTransferMmk || 1000);
      if (amountMmk < minT) return res.status(400).json({ ok: false, error: `အနည်းဆုံး ${minT.toLocaleString()} MMK မှ စတင်ပြောင်းလဲနိုင်သည်` });
      const hostU = (db.users || []).find((u) => (sa.linkedTivoUserId && u.userId === sa.linkedTivoUserId) || u.email === sa.email);
      if (!hostU) return res.status(404).json({ ok: false, error: 'ချိတ်ဆက်ထားသော TIVO SHOP အကောင့် မတွေ့ပါ' });
      bal.availableMmk -= amountMmk; bal.withdrawnMmk += amountMmk;
      st.creatorBalances[sa.studioId] = bal;
      hostU.walletBalanceMmk = Number(hostU.walletBalanceMmk || 0) + amountMmk;
      hostU.walletHistory = Array.isArray(hostU.walletHistory) ? hostU.walletHistory : [];
      hostU.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk, balanceAfter: hostU.walletBalanceMmk, note: `Creator Gift Transfer (${sa.studioId})`, createdAt: new Date().toISOString() });
      const rec = { id: `WD-${Date.now()}`, studioId: sa.studioId, channelName: sa.channelName, mode: 'shop_wallet', amountMmk, feeMmk: 0, netMmk: amountMmk, status: 'COMPLETED', targetAccount: hostU.userId, createdAt: new Date().toISOString() };
      st.withdrawals.unshift(rec); saveState(); saveDB();
      return res.json({ ok: true, withdrawal: rec, balance: bal, message: `${amountMmk.toLocaleString()} MMK ကို TIVO SHOP Wallet ထဲ ချက်ချင်းပြောင်းထည့်ပြီးပါပြီ` });
    }

    if (amountMmk < Number(rules.minMmk || 10000)) return res.status(400).json({ ok: false, error: `ဘဏ်သို့ထုတ်ယူရန် အနည်းဆုံး ${Number(rules.minMmk).toLocaleString()} MMK ရှိရပါမည်` });
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTotal = st.withdrawals.filter((w) => w.studioId === sa.studioId && w.mode === 'bank' && w.status !== 'REJECTED' && String(w.createdAt).startsWith(todayStr)).reduce((s, w) => s + Number(w.amountMmk || 0), 0);
    if (todayTotal + amountMmk > Number(rules.maxDailyMmk || 500000)) {
      return res.status(400).json({ ok: false, error: `တစ်နေ့ အများဆုံးထုတ်ယူခွင့် ${Number(rules.maxDailyMmk).toLocaleString()} MMK ကျော်လွန်နေပါသည်` });
    }
    const bankName = String(b.bankName || 'KBZPay').trim().slice(0, 48);
    const accountName = String(b.accountName || '').trim().slice(0, 64);
    const accountNumber = String(b.accountNumber || '').trim().slice(0, 48);
    if (!accountName || accountNumber.length < 5) return res.status(400).json({ ok: false, error: 'ဘဏ်အကောင့်အမည်နှင့် နံပါတ် အပြည့်အစုံ ထည့်ပေးပါ' });

    const feeMmk = Math.round((amountMmk * Number(rules.feePercent || 0)) / 100);
    const netMmk = Math.max(0, amountMmk - feeMmk);
    bal.availableMmk -= amountMmk;
    st.creatorBalances[sa.studioId] = bal;
    const rec = { id: `WD-${Date.now()}`, studioId: sa.studioId, channelName: sa.channelName, mode: 'bank', amountMmk, feeMmk, netMmk, bankName, accountName, accountNumber, status: 'PENDING', createdAt: new Date().toISOString() };
    st.withdrawals.unshift(rec); st.withdrawals = st.withdrawals.slice(0, 250); saveState();
    pushAdminAlert(io, { type: 'withdrawal', severity: 'warn', title: `Creator ငွေထုတ်တောင်းဆိုမှု (${netMmk.toLocaleString()} MMK)`, detail: `${sa.channelName} • ${bankName} (${accountNumber})`, refId: rec.id });
    res.json({ ok: true, withdrawal: rec, balance: bal, message: `ငွေထုတ်လွှာ (${netMmk.toLocaleString()} MMK) တင်သွင်းပြီးပါပြီ — Admin စစ်ဆေးလွှဲပေးပါမည်။` });
  });

  // ---------------- 5. STREAMER BLOCK VIEWER + LIVE REPORT + BAN APPEAL ----------------
  app.post('/api/v47/studio/block-viewer', (req, res) => {
    const sa = getAuthStudioAccount(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), b = req.body || {};
    const targetUserId = String(b.userId || '').trim();
    if (!targetUserId) return res.status(400).json({ ok: false, error: 'User ID required' });
    st.creatorBlockedViewers[sa.studioId] = Array.isArray(st.creatorBlockedViewers[sa.studioId]) ? st.creatorBlockedViewers[sa.studioId] : [];
    if (b.unblock) {
      st.creatorBlockedViewers[sa.studioId] = st.creatorBlockedViewers[sa.studioId].filter((x) => x.userId !== targetUserId);
    } else if (!st.creatorBlockedViewers[sa.studioId].some((x) => x.userId === targetUserId)) {
      st.creatorBlockedViewers[sa.studioId].unshift({ userId: targetUserId, userName: String(b.userName || targetUserId).slice(0, 48), reason: String(b.reason || 'Blocked by streamer').slice(0, 120), blockedAt: new Date().toISOString() });
      io.emit('live:viewer-kicked', { roomId: b.roomId || '', ownerUserId: sa.studioId, targetUserId, reason: 'Streamer မှ သင့်အား ဤ Channel မှ Block လိုက်ပါသည်' });
    }
    saveState();
    res.json({ ok: true, blockedViewers: st.creatorBlockedViewers[sa.studioId] });
  });

  app.post('/api/v47/reports', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), b = req.body || {}, db = getDb() || {};
    const roomId = String(b.roomId || '').trim();
    const rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const category = String(b.category || 'စည်းကမ်းချိုးဖောက်မှု').trim().slice(0, 60);
    const customText = String(b.customText || b.reason || '').trim().slice(0, 320);
    if (!category && !customText) return res.status(400).json({ ok: false, error: 'တိုင်ကြားရသည့် အကြောင်းအရင်း ရေးပါ' });
    const rep = {
      id: `REP-${Date.now()}`,
      reporterId: sa?.studioId || u?.userId || 'guest',
      reporterName: sa?.channelName || u?.name || 'Guest Viewer',
      reporterType: sa ? 'studio' : (u ? 'user' : 'guest'),
      targetId: String(b.targetId || rm?.ownerUserId || ''),
      targetName: String(b.targetName || rm?.channelName || b.roomTitle || 'Unknown'),
      targetType: b.targetType || (rm ? 'studio' : 'user'),
      roomId, roomTitle: String(b.roomTitle || rm?.title || ''),
      category, customText, status: 'OPEN', adminAction: '', createdAt: new Date().toISOString(),
    };
    const st = getState();
    st.reports.unshift(rep); st.reports = st.reports.slice(0, 250); saveState();
    pushAdminAlert(io, { type: 'report', severity: 'danger', title: `တိုင်ကြားမှုအသစ် (${category})`, detail: `တိုင်သူ: ${rep.reporterName} → တိုင်ခံရသူ: ${rep.targetName}`, refId: rep.id });
    res.json({ ok: true, report: rep });
  });

  app.post('/api/v47/appeals', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), b = req.body || {};
    const accountId = String(b.accountId || sa?.studioId || u?.userId || '').trim().slice(0, 48);
    const contact = String(b.contact || sa?.email || u?.email || '').trim().slice(0, 80);
    const message = String(b.message || '').trim().slice(0, 400);
    if (!accountId || message.length < 6) return res.status(400).json({ ok: false, error: 'အကောင့် ID (TV-ID / ST-ID) နှင့် အယူခံစာ အပြည့်အစုံ ရေးပါ' });
    const ap = {
      id: `APL-${Date.now()}`, accountId, accountType: accountId.startsWith('ST-') ? 'studio' : 'user',
      name: String(b.name || sa?.channelName || u?.name || accountId).slice(0, 60),
      contact, message, status: 'PENDING', adminReply: '', createdAt: new Date().toISOString(),
    };
    const st = getState();
    st.appeals.unshift(ap); st.appeals = st.appeals.slice(0, 200); saveState();
    pushAdminAlert(io, { type: 'appeal', severity: 'warn', title: `အကောင့်ပိတ် အယူခံစာ (${accountId})`, detail: message.slice(0, 120), refId: ap.id });
    res.json({ ok: true, appeal: ap, message: 'အယူခံစာကို Admin ထံ ပေးပို့ပြီးပါပြီ' });
  });

  // ---------------- 6. 100% HIGH-SECURITY BLUE MARK (FREE + PAID + ADMIN GRANT/REVOKE) ----------------
  app.get('/api/v47/bluemark/status', (req, res) => {
    const u = getAuthUser(req), s = getAuthStudioAccount(req);
    const actorId = s?.studioId || u?.userId || '';
    if (!actorId) return res.status(401).json({ ok: false, error: 'Login required' });
    const st = getState();
    res.json({
      ok: true, actorId, actorType: s ? 'studio' : 'user',
      verified: Boolean(s ? s.studioVerified : u?.verified),
      securityLockEnabled: Boolean(st.verifiedSecurityLocks[actorId]),
      config: st.blueMarkConfig,
      applications: st.blueMarkQueue.filter((a) => a.actorId === actorId).slice(0, 5),
    });
  });

  app.post('/api/v47/bluemark/apply', (req, res) => {
    const u = getAuthUser(req), s = getAuthStudioAccount(req), db = getDb() || {};
    if (!u && !s) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ပြီးမှ လျှောက်ထားနိုင်ပါသည်' });
    const b = req.body || {};
    if (b.nrcImage || b.idCardImage || b.passportImage || b.documentBase64) return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင်/အထောက်အထားပုံ တင်ရန် လုံးဝမလိုပါ (Zero-ID High-Security)' });

    const st = getState(), cfg = st.blueMarkConfig;
    const actorId = s?.studioId || u.userId, actorType = s ? 'studio' : 'user';
    const channelName = String(b.channelName || s?.channelName || u?.name || '').trim().slice(0, 60);
    const handle = String(b.handle || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 28);
    const planType = ['free', 'paid_wallet', 'paid_bank'].includes(b.planType) ? b.planType : 'free';
    const securityPin = String(b.securityPin || '').trim();

    if (channelName.length < 2) return res.status(400).json({ ok: false, error: 'အမည်/Channel အမည် ထည့်ပါ' });
    if (handle.length < 3) return res.status(400).json({ ok: false, error: 'Handle (@username) အနည်းဆုံး ၃ လုံး ထည့်ပါ' });
    if (cfg.requireSecurityPin && !/^\d{6}$/.test(securityPin)) return res.status(400).json({ ok: false, error: 'Blue Mark 100% လုံခြုံရေးအတွက် ဂဏန်း ၆ လုံး Security PIN သတ်မှတ်ပါ' });
    if (!b.pledgeAccepted) return res.status(400).json({ ok: false, error: 'လုံခြုံရေး စည်းကမ်းချက်ကို သဘောတူရန် အမှန်ခြစ်ပါ' });
    if (st.blueMarkQueue.find((a) => a.actorId === actorId && a.status === 'PENDING')) return res.status(409).json({ ok: false, error: 'စိစစ်နေဆဲ လျှောက်လွှာတစ်ခု ရှိနေပါသည်' });
    if (st.blueMarkQueue.find((a) => a.handle === handle && a.actorId !== actorId && String(a.status).startsWith('APPROVED'))) return res.status(409).json({ ok: false, error: `@${handle} ကို အခြားအကောင့်က သုံးပြီးသားဖြစ်ပါသည်` });

    let paidAmountMmk = 0, bankName = '', txId = '', slipUrl = '';
    if (planType === 'paid_wallet') {
      const price = Number(cfg.paidPriceMmk || 15000);
      const payer = u || (s?.linkedTivoUserId ? (db.users || []).find((x) => x.userId === s.linkedTivoUserId) : null);
      if (!payer || Number(payer.walletBalanceMmk || 0) < price) return res.status(400).json({ ok: false, error: `TIVO Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${price.toLocaleString()} MMK လိုအပ်သည်)` });
      payer.walletBalanceMmk -= price;
      payer.walletHistory = Array.isArray(payer.walletHistory) ? payer.walletHistory : [];
      payer.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: price, balanceAfter: payer.walletBalanceMmk, note: `Blue Mark Verification (${handle})`, createdAt: new Date().toISOString() });
      saveDB(); paidAmountMmk = price;
    } else if (planType === 'paid_bank') {
      paidAmountMmk = Number(cfg.paidPriceMmk || 15000);
      bankName = String(b.bankName || 'KBZPay').slice(0, 48);
      txId = String(b.txId || '').trim().slice(0, 80);
      if (txId.length < 4) return res.status(400).json({ ok: false, error: 'ငွေလွှဲ Transaction ID ထည့်ပါ' });
      if (b.slipBase64) {
        try { const sv = saveBase64Asset(b.slipBase64, 'bm-slip', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; }
        catch (e) { return res.status(400).json({ ok: false, error: e.message }); }
      }
    }

    const ip = extractClientIp(req);
    const deviceHash = crypto.createHash('sha256').update(`${b.deviceSeed || req.headers['user-agent'] || ''}|${ip}`).digest('hex').slice(0, 16);
    if (securityPin) st.verifiedSecurityLocks[actorId] = { pinHash: crypto.createHash('sha256').update(securityPin).digest('hex'), deviceHash, lockedAt: new Date().toISOString() };

    const socialProofUrl = String(b.socialProofUrl || '').trim().slice(0, 220);
    const contactEmail = String(b.contactEmail || s?.email || u?.email || '').trim().toLowerCase();
    const contactPhone = String(b.contactPhone || s?.phone || u?.phone || '').trim().slice(0, 32);
    const risk = computeBlueMarkRisk({ user: s || u, handle, socialProofUrl, contactEmail, contactPhone, deviceHash, ip, recentApps: st.blueMarkQueue });
    const entry = {
      id: `BM-${Date.now()}`, actorId, actorType, channelName, handle, planType, paidAmountMmk, bankName, txId, slipUrl,
      socialProofUrl, contactEmail, contactPhone, note: String(b.note || '').slice(0, 240),
      deviceHash, ip, riskScore: risk.score, riskLevel: risk.level, securitySignals: risk.signals,
      securityPinSet: Boolean(securityPin), status: 'PENDING', createdAt: new Date().toISOString(),
    };
    st.blueMarkQueue.unshift(entry); st.blueMarkQueue = st.blueMarkQueue.slice(0, 200); saveState();
    pushAdminAlert(io, { type: 'bluemark', severity: risk.level === 'HIGH' ? 'danger' : 'info', title: `Blue Mark လျှောက်လွှာ (${planType})`, detail: `${channelName} (@${handle}) • Risk ${risk.level}(${risk.score})`, refId: entry.id });
    res.json({ ok: true, application: entry });
  });

  // ---------------- 7. STUDIO AI ASSISTANT (SHOUTOUT / TITLE / GIFT SCRIPT) ----------------
  app.post('/api/v47/studio/ai-assist', (req, res) => {
    const b = req.body || {};
    const prompt = String(b.prompt || '').trim();
    const lang = String(b.lang || 'my');
    const channel = String(b.channelName || 'TIVO Creator');
    let reply = '';
    if (lang === 'en') {
      reply = prompt.toLowerCase().includes('gift')
        ? `Huge shoutout to our supporter! Thank you for fueling ${channel} on TIVO STUDIO — keep the hearts coming!`
        : `Welcome everyone to ${channel} Live on TIVO STUDIO! Double-tap the screen for hearts, follow the channel, and top up instantly at TIVO SHOP.`;
    } else if (lang === 'th') {
      reply = `ยินดีต้อนรับสู่ไลฟ์ของ ${channel} บน TIVO STUDIO! กดหัวใจและติดตามช่องไว้ได้เลยครับ`;
    } else {
      reply = /လက်ဆောင်|gift|စိန်|uc/i.test(prompt)
        ? `${channel} Live ကို လက်ဆောင်ပေးပြီး အားပေးတဲ့အတွက် အထူးကျေးဇူးတင်ပါတယ်ဗျာ — စခရင်ကို နှစ်ချက်တို့ပြီး အသဲလေးတွေ ပေးသွားကြပါဦး။`
        : `${channel} ရဲ့ တိုက်ရိုက် Live ထုတ်လွှင့်မှုမှ ကြိုဆိုပါတယ် — Follow လုပ်ထားပြီး TIVO SHOP မှာ ဂိမ်းစိန်နဲ့ UC တွေ အမြန်ဆုံး ဖြည့်သွင်းနိုင်ပါတယ်ဗျာ။`;
    }
    res.json({ ok: true, reply });
  });

  // ---------------- 8. ADMIN MASTER CONTROL ENDPOINTS ----------------
  app.get('/api/v47/admin/state', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {};
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      state: st,
      activeTheme: detectActiveTheme(st.themeConfig.override),
      themeCatalog: Object.values(SEASONAL_THEMES),
      suspiciousSlips: scanSuspiciousSlips(db, st),
    });
  });

  app.post('/api/v47/admin/alerts/read-all', requireAdmin, (req, res) => {
    getState().adminAlerts.forEach((a) => { a.read = true; });
    saveState(); res.json({ ok: true });
  });

  app.post('/api/v47/admin/theme', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    st.themeConfig = { override: String(b.override || 'auto'), enableSeasonalButtons: b.enableSeasonalButtons !== false };
    saveState();
    const activeTheme = detectActiveTheme(st.themeConfig.override);
    io.emit('v47:theme-updated', activeTheme);
    res.json({ ok: true, activeTheme, themeConfig: st.themeConfig });
  });

  app.post('/api/v47/admin/upload', requireAdmin, (req, res) => {
    try { const sv = saveBase64Asset(req.body?.dataUrl, req.body?.prefix || 'ad'); if (!sv) return res.status(400).json({ ok: false, error: 'Invalid file' }); res.json({ ok: true, ...sv }); }
    catch (e) { res.status(400).json({ ok: false, error: e.message }); }
  });

  app.post('/api/v47/admin/ads/settings', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    st.adSettings = { enabled: b.enabled !== false, dailyLimit: Math.max(1, Math.min(20, Number(b.dailyLimit || 2))), strictPlatformIsolation: b.strictPlatformIsolation !== false, hideSelfDownloadInNativeApp: b.hideSelfDownloadInNativeApp !== false };
    saveState(); res.json({ ok: true, adSettings: st.adSettings });
  });

  app.post('/api/v47/admin/ads', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {}, title = String(b.title || '').trim();
    if (!title) return res.status(400).json({ ok: false, error: 'ကြော်ငြာခေါင်းစဉ် ထည့်ပါ' });
    const id = b.id || `ad-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const ex = st.ads.find((x) => x.id === id);
    const obj = {
      id, platform: ['shop', 'studio', 'both'].includes(b.platform) ? b.platform : 'shop',
      surface: ['web', 'app', 'both'].includes(b.surface) ? b.surface : 'web',
      placement: ['interstitial', 'top_banner', 'bottom_dock', 'all'].includes(b.placement) ? b.placement : 'interstitial',
      active: b.active !== false, title: title.slice(0, 80), subtitle: String(b.subtitle || '').slice(0, 140),
      promoHeadline: String(b.promoHeadline || '').slice(0, 180), mediaType: b.mediaType === 'video' ? 'video' : 'image',
      mediaUrl: String(b.mediaUrl || '/assets/images/og-banner.png?v=470').trim(),
      appIconUrl: String(b.appIconUrl || (b.platform === 'studio' ? '/assets/images/studio-logo.png?v=470' : '/assets/images/tivo-logo.png?v=470')).trim(),
      appRating: String(b.appRating || '4.9').slice(0, 8), appCategory: String(b.appCategory || 'App').slice(0, 32),
      appDeveloper: String(b.appDeveloper || 'TIVO Official').slice(0, 48), skipSeconds: Math.max(0, Math.min(600, Number(b.skipSeconds ?? 5))),
      ctaLabel: String(b.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ရန်').slice(0, 40), ctaUrl: String(b.ctaUrl || '').trim(),
      fileLabel: String(b.fileLabel || 'သွင်းရန်').slice(0, 40), fileUrl: String(b.fileUrl || '').trim(), fileName: String(b.fileName || '').slice(0, 80),
      impressions: ex ? Number(ex.impressions || 0) : 0, clicks: ex ? Number(ex.clicks || 0) : 0, createdAt: ex ? ex.createdAt : new Date().toISOString(),
    };
    if (ex) Object.assign(ex, obj); else st.ads.unshift(obj);
    saveState(); res.json({ ok: true, ad: obj });
  });
  app.delete('/api/v47/admin/ads/:id', requireAdmin, (req, res) => { const st = getState(); st.ads = st.ads.filter((x) => x.id !== req.params.id); saveState(); res.json({ ok: true }); });

  app.post('/api/v47/admin/geo', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    const split = (v, up = false) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\n]+/)).map((x) => (up ? String(x).trim().toUpperCase() : String(x).trim())).filter(Boolean))];
    st.geoRules = { enabled: Boolean(b.enabled), mode: b.mode === 'whitelist' ? 'whitelist' : 'blacklist', countries: split(b.countries, true), regions: split(b.regions, false), blockedIps: split(b.blockedIps, false), allowlistIps: split(b.allowlistIps, false), blockMessageMy: String(b.blockMessageMy || st.geoRules.blockMessageMy).slice(0, 240), blockMessageEn: String(b.blockMessageEn || st.geoRules.blockMessageEn).slice(0, 240) };
    saveState(); res.json({ ok: true, geoRules: st.geoRules });
  });
  app.get('/api/v47/admin/geo/test', requireAdmin, async (req, res) => {
    const st = getState(), liveGeo = await resolveGeo(req);
    const probe = { ip: String(req.query.ip || liveGeo.ip || '').trim(), country: String(req.query.country || liveGeo.country || '').trim().toUpperCase(), region: String(req.query.region || liveGeo.region || '').trim() };
    res.json({ ok: true, probe, liveGeo, verdict: evaluateGeoRules(probe, st.geoRules) });
  });

  app.post('/api/v47/admin/bluemark/config', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    st.blueMarkConfig = {
      allowFreeApplication: b.allowFreeApplication !== false,
      allowPaidApplication: b.allowPaidApplication !== false,
      paidPriceMmk: Math.max(0, Number(b.paidPriceMmk ?? 15000)),
      freeTrialDays: Math.max(0, Number(b.freeTrialDays ?? 30)),
      requireSecurityPin: b.requireSecurityPin !== false,
    };
    saveState(); res.json({ ok: true, blueMarkConfig: st.blueMarkConfig });
  });

  app.post('/api/v47/admin/bluemark/direct', requireAdmin, (req, res) => {
    const db = getDb() || {}, b = req.body || {};
    const targetId = String(b.targetId || '').trim();
    const grant = b.grant !== false;
    const reason = String(b.reason || (grant ? 'Admin Free Grant' : 'Revoked by Admin')).slice(0, 160);
    let found = false;
    if (targetId.startsWith('ST-')) {
      const sa = (db.studioAccounts || []).find((a) => a.studioId === targetId);
      if (sa) { sa.studioVerified = grant; found = true; saveDB(); }
    } else {
      const u = (db.users || []).find((x) => x.userId === targetId || x.email === targetId);
      if (u) { u.verified = grant; u.blueMark = grant; found = true; saveDB(); }
    }
    if (!found) return res.status(404).json({ ok: false, error: `အကောင့် (${targetId}) မတွေ့ပါ` });
    pushAdminAlert(io, { type: 'bluemark_direct', severity: 'info', title: grant ? `Free Blue Mark ပေးပြီး (${targetId})` : `Blue Mark ဖြုတ်ပြီး (${targetId})`, detail: reason });
    res.json({ ok: true, targetId, verified: grant });
  });

  app.post('/api/v47/admin/bluemark/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, entry = st.blueMarkQueue.find((a) => a.id === req.params.id);
    if (!entry) return res.status(404).json({ ok: false, error: 'Not found' });
    const dec = String(req.body?.decision || 'REJECTED').toUpperCase();
    const ok = dec === 'APPROVED_BLUE' || dec === 'APPROVED_CREATOR';
    entry.status = dec; entry.reviewedAt = new Date().toISOString();
    if (entry.actorType === 'studio') { const sa = (db.studioAccounts || []).find((a) => a.studioId === entry.actorId); if (sa) { sa.studioVerified = ok; saveDB(); } }
    else { const u = (db.users || []).find((x) => x.userId === entry.actorId); if (u) { u.verified = ok; u.blueMark = ok; saveDB(); } }
    saveState(); res.json({ ok: true, entry });
  });

  app.post('/api/v47/admin/gifts/config', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    if (Array.isArray(b.giftCatalog)) {
      st.giftCatalog = b.giftCatalog.map((g) => ({
        id: String(g.id || `g-${Date.now()}`).replace(/[^a-z0-9_-]/gi, ''),
        name: String(g.name || 'Gift').slice(0, 40),
        labelMy: String(g.labelMy || g.name || 'Gift').slice(0, 60),
        labelEn: String(g.labelEn || g.name || 'Gift').slice(0, 60),
        priceMmk: Math.max(0, Number(g.priceMmk || 0)),
        durationSec: Math.max(3, Math.min(30, Number(g.durationSec || 6))),
        tier: String(g.tier || 'basic'), color: String(g.color || '#FACC15'), active: g.active !== false,
      }));
    }
    if (b.aiVoiceConfig) {
      st.aiVoiceConfig = { ...st.aiVoiceConfig, enabled: b.aiVoiceConfig.enabled !== false, rate: Math.max(0.6, Math.min(1.6, Number(b.aiVoiceConfig.rate || 1))), pitch: Math.max(0.6, Math.min(1.6, Number(b.aiVoiceConfig.pitch || 1))), announceGameGifts: b.aiVoiceConfig.announceGameGifts !== false, allowViewerVoiceMessage: b.aiVoiceConfig.allowViewerVoiceMessage !== false };
    }
    saveState(); res.json({ ok: true, giftCatalog: st.giftCatalog, aiVoiceConfig: st.aiVoiceConfig });
  });

  app.post('/api/v47/admin/gifts/orders/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, ord = st.giftOrders.find((o) => o.id === req.params.id);
    if (!ord || ord.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Order not pending' });
    const approve = req.body?.approve === true; ord.status = approve ? 'APPROVED' : 'REJECTED';
    if (approve) {
      const ev = { id: `GFT-${Date.now()}-bank`, roomId: ord.roomId, ownerUserId: ord.ownerUserId, senderId: ord.senderId, senderName: ord.senderName, senderAvatar: ord.senderAvatar, giftKind: ord.giftKind, giftId: ord.giftId, giftName: ord.giftName, giftLabel: ord.giftLabel, amountMmk: ord.amountMmk, durationSec: ord.durationSec || 8, color: ord.color, paymentMethod: 'bank', gameTarget: ord.gameTarget, message: ord.message, createdAt: new Date().toISOString() };
      st.giftLedger.unshift(ev);
      if (ord.giftKind !== 'game' && ord.ownerUserId) {
        const cur = st.creatorBalances[ord.ownerUserId] || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
        cur.availableMmk += Number(ord.amountMmk || 0); cur.totalEarnedMmk += Number(ord.amountMmk || 0);
        st.creatorBalances[ord.ownerUserId] = cur;
      }
      io.to(`room:${ord.roomId}`).emit('live:room-gift', ev);
      io.emit(`studio:room-gift:${ord.ownerUserId}`, ev);
    }
    saveState(); res.json({ ok: true, order: ord });
  });

  app.post('/api/v47/admin/withdrawal-rules', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    st.withdrawalRules = {
      enabled: b.enabled !== false,
      minMmk: Math.max(1000, Number(b.minMmk || 10000)),
      maxDailyMmk: Math.max(10000, Number(b.maxDailyMmk || 500000)),
      feePercent: Math.max(0, Math.min(40, Number(b.feePercent ?? 5))),
      allowTransferToShopWallet: b.allowTransferToShopWallet !== false,
      minTransferMmk: Math.max(100, Number(b.minTransferMmk || 1000)),
    };
    saveState(); res.json({ ok: true, withdrawalRules: st.withdrawalRules });
  });

  app.post('/api/v47/admin/withdrawals/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), wd = st.withdrawals.find((w) => w.id === req.params.id);
    if (!wd || wd.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Withdrawal not pending' });
    const approve = req.body?.approve === true;
    wd.status = approve ? 'PAID' : 'REJECTED';
    wd.reviewedAt = new Date().toISOString();
    const bal = st.creatorBalances[wd.studioId] || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
    if (approve) bal.withdrawnMmk += Number(wd.amountMmk || 0);
    else bal.availableMmk += Number(wd.amountMmk || 0);
    st.creatorBalances[wd.studioId] = bal;
    saveState(); res.json({ ok: true, withdrawal: wd });
  });

  app.post('/api/v47/admin/reports/:id/action', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, rep = st.reports.find((r) => r.id === req.params.id);
    if (!rep) return res.status(404).json({ ok: false, error: 'Report not found' });
    const action = String(req.body?.action || 'dismiss');
    const reason = String(req.body?.reason || rep.category || 'Violation').slice(0, 160);
    rep.adminAction = action; rep.status = 'RESOLVED'; rep.resolvedAt = new Date().toISOString();
    if (action === 'ban_target' && rep.targetId) {
      if (rep.targetId.startsWith('ST-')) {
        const sa = (db.studioAccounts || []).find((a) => a.studioId === rep.targetId);
        if (sa) { sa.banned = true; sa.banReason = reason; saveDB(); }
      } else {
        const u = (db.users || []).find((x) => x.userId === rep.targetId);
        if (u) { u.banned = true; u.banReason = reason; saveDB(); }
      }
      if (rep.roomId) io.emit('studio:force-stop', { roomId: rep.roomId, reason });
    } else if (action === 'stop_live' && rep.roomId) {
      const rm = (db.liveRooms || []).find((r) => r.id === rep.roomId);
      if (rm) { rm.isLive = false; saveDB(); }
      io.emit('studio:force-stop', { roomId: rep.roomId, reason });
    }
    saveState(); res.json({ ok: true, report: rep });
  });

  app.post('/api/v47/admin/appeals/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, ap = st.appeals.find((a) => a.id === req.params.id);
    if (!ap) return res.status(404).json({ ok: false, error: 'Appeal not found' });
    const approve = req.body?.approve === true;
    ap.status = approve ? 'APPROVED_UNBANNED' : 'REJECTED';
    ap.adminReply = String(req.body?.reply || '').slice(0, 200);
    ap.reviewedAt = new Date().toISOString();
    if (approve) {
      if (ap.accountType === 'studio') {
        const sa = (db.studioAccounts || []).find((a) => a.studioId === ap.accountId);
        if (sa) { sa.banned = false; sa.banReason = ''; saveDB(); }
      } else {
        const u = (db.users || []).find((x) => x.userId === ap.accountId);
        if (u) { u.banned = false; u.banReason = ''; saveDB(); }
      }
    }
    saveState(); res.json({ ok: true, appeal: ap });
  });
}

module.exports = { loadState, getState, geoBlockMiddleware, checkSocketGeo, mountV47Routes, detectActiveTheme };
