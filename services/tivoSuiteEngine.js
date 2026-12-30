const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
let bcrypt = null;
try { bcrypt = require('bcryptjs'); } catch (_) { try { bcrypt = require('bcrypt'); } catch (_) {} }

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SUITE_FILE = path.join(DATA_DIR, 'tivo-suite-v452.json');
const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads', 'suite');

const DEFAULT_GIFTS = [
  { id: 'gift_rose',      name: 'Rose',          labelMy: 'နှင်းဆီပန်း',     priceMmk: 100,    maxChars: 20,  durationSec: 4,  tier: 'small' },
  { id: 'gift_heart',     name: 'Heart Balloon', labelMy: 'အသဲပူဖောင်း',    priceMmk: 500,    maxChars: 30,  durationSec: 5,  tier: 'small' },
  { id: 'gift_star',      name: 'Lucky Star',    labelMy: 'ကြယ်စင်',         priceMmk: 1000,   maxChars: 45,  durationSec: 6,  tier: 'medium' },
  { id: 'gift_coffee',    name: 'VIP Coffee',    labelMy: 'VIP ကော်ဖီ',      priceMmk: 2000,   maxChars: 60,  durationSec: 6,  tier: 'medium' },
  { id: 'gift_firework',  name: 'Firework',      labelMy: 'မီးရှူးမီးပန်း',    priceMmk: 3000,   maxChars: 80,  durationSec: 7,  tier: 'medium' },
  { id: 'gift_crown',     name: 'Golden Crown',  labelMy: 'ရွှေသရဖူ',        priceMmk: 5000,   maxChars: 100, durationSec: 8,  tier: 'high' },
  { id: 'gift_car',       name: 'Sports Car',    labelMy: 'ပြိုင်ကား',        priceMmk: 15000,  maxChars: 120, durationSec: 10, tier: 'high' },
  { id: 'gift_dragon',    name: 'Royal Dragon',  labelMy: 'နဂါးမင်း',        priceMmk: 50000,  maxChars: 140, durationSec: 12, tier: 'legend' },
  { id: 'gift_castle',    name: 'Galaxy Castle', labelMy: 'နန်းတော်ကြီး',     priceMmk: 100000, maxChars: 160, durationSec: 15, tier: 'legend' },
];

const DEFAULT_DIAMOND_PACKS = [
  { id: 'dia_86',   game: 'MLBB',      label: '86 Diamonds',     priceMmk: 4800,  maxChars: 60,  durationSec: 7 },
  { id: 'dia_172',  game: 'MLBB',      label: '172 Diamonds',    priceMmk: 9500,  maxChars: 80,  durationSec: 8 },
  { id: 'dia_257',  game: 'MLBB',      label: '257 Diamonds',    priceMmk: 14200, maxChars: 100, durationSec: 9 },
  { id: 'dia_514',  game: 'MLBB',      label: '514 Diamonds',    priceMmk: 28000, maxChars: 130, durationSec: 11 },
  { id: 'dia_wkp',  game: 'MLBB',      label: 'Weekly Pass',     priceMmk: 6200,  maxChars: 75,  durationSec: 8 },
  { id: 'uc_60',    game: 'PUBG',      label: '60 UC',           priceMmk: 3500,  maxChars: 60,  durationSec: 7 },
  { id: 'uc_325',   game: 'PUBG',      label: '325 UC',          priceMmk: 17500, maxChars: 100, durationSec: 9 },
  { id: 'ff_100',   game: 'Free Fire', label: '100 Diamonds',    priceMmk: 3400,  maxChars: 60,  durationSec: 7 },
  { id: 'ff_520',   game: 'Free Fire', label: '520 Diamonds',    priceMmk: 16800, maxChars: 100, durationSec: 9 },
];

const DEFAULT_SETTINGS = {
  requireLinkedShopForLive: true,
  allowLiveStreaming: true,
  allowDiamondUcGifts: true,
  allowGiftTtsVoice: true,
  allowVideoUploads: true,
  // Money auto vs manual controls
  autoApproveGiftBankSlip: false,
  autoApproveGiftExchange: false,
  autoApproveBankWithdraw: false,
  autoApproveShopTopup: false,
  giftExchangeRatePercent: 90,
  giftExchangeMinMmk: 1000,
  withdrawMinMmk: 10000,
  withdrawMaxDailyMmk: 1000000,
  withdrawFeePercent: 5,
  // Blue Mark controls
  blueMarkEnabled: true,
  blueMarkShopEnabled: true,
  blueMarkStudioEnabled: true,
  aiEnabledShop: true,
  aiEnabledStudio: true,
  seasonMode: 'auto',
  seasonMonth: 12,
  seasonShopEnabled: true,
  seasonStudioEnabled: true,
  geoBlockShopEnabled: false,
  geoBlockStudioEnabled: false,
  blockedCountriesShop: [],
  blockedCountriesStudio: [],
  blueMarkFreeTrialEnabled: true,
  blueMarkAutoApproveTrial: true,
  blueMarkPaidEnabled: true,
  blueMarkTrialDays: 30,
  blueMarkMonthlyPriceMmk: 15000,
  blueMarkMinAge: 16,
  // Security & Geo-Blocking
  strictTwoDeviceSecurity: true,
  maxDevicesPerAccount: 1,
  geoBlockEnabled: false,
  blockedCountries: [], // ISO-2 codes e.g. ['CN','KP']
};

function defaultSuiteState() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    giftCatalog: DEFAULT_GIFTS.map((x) => ({ ...x })),
    diamondPacks: DEFAULT_DIAMOND_PACKS.map((x) => ({ ...x })),
    studioLinks: {},          // studioId -> { shopUserId, shopName, linkedAt }
    studioGiftConfigs: {},    // studioId -> { acceptGameGifts, game, gameId, serverId }
    creatorWallets: {},       // studioId -> { availableMmk, totalGiftMmk, totalWithdrawnMmk }
    liveHearts: {},           // roomId/studioId -> totalCount
    follows: [],              // { followerId, followerName, followerAvatar, targetId, targetType, createdAt }
    videos: [],               // { id, studioId, channelName, avatar, verified, title, game, kind, videoUrl, thumbUrl, views, likes: [], comments: [], createdAt }
    giftOrders: [],           // { id, kind:'gift'|'diamond', roomId, studioId, studioName, senderId, senderName, senderAvatar, giftId, giftName, amountMmk, message, paymentMethod:'wallet'|'bank', bankName, txId, slipUrl, gameInfo, status:'PENDING'|'APPROVED'|'REJECTED', createdAt }
    exchanges: [],            // { id, studioId, channelName, shopUserId, grossMmk, ratePercent, netMmk, status:'PENDING'|'APPROVED'|'REJECTED', createdAt }
    withdrawals: [],          // { id, actorId, actorType:'shop'|'studio', userName, shopUserId, grossMmk, feePercent, netMmk, bankName, accountName, accountNumber, status:'PENDING'|'PAID'|'REJECTED', createdAt }
    blockedViewers: {},       // studioId -> [{ userId, userName, reason, blockedAt }]
    reports: [],              // { id, reporterId, reporterName, reporterType, targetId, targetName, targetType, category, reason, status:'OPEN'|'ACTIONED'|'DISMISSED', adminAction, banReason, banUntil, createdAt }
    appeals: [],              // { id, actorId, actorName, actorType, message, status:'PENDING'|'APPROVED'|'REJECTED', reply, createdAt }
    bans: {},                 // actorId -> { actorId, actorType, permanent, until, reason, reportId, bannedAt }
    blueMarks: {},            // actorId -> { actorId, actorType, active, plan:'trial_1m'|'paid_1m'|'paid_2m'|'paid_3m'|'direct', trialUsed:true, grantedAt, expiresAt }
    blueMarkApps: [],         // { id, actorId, actorType, fullName, age, phone, gmail, securityPinHash, facePhotoUrl, faceLivenessScore, faceSharpnessScore, planMonths, isFreeTrial, amountMmk, paymentMethod, bankName, txId, slipUrl, status:'PENDING'|'APPROVED'|'REJECTED', note, createdAt }
    devices: {},              // actorId -> [{ deviceId, actorId, actorType, actorName, model, os, browser, ip, country, firstSeen, lastSeen, blocked, verified }]
    manualReleases: {
      shop: { enabled: false, releaseId: '', latestVersion: '45.18.0', notes: '', apkUrl: '/api/v48/download-shop-apk', updatedAt: '' },
      studio: { enabled: false, releaseId: '', latestVersion: '45.18.0', notes: '', apkUrl: '/api/v48/download-studio-apk', updatedAt: '' },
    },
    ads: {
      shop: {
        enabled: true,
        title: 'TIVO SHOP Official App',
        developer: 'TIVO Official',
        category: 'Gaming & Shopping',
        rating: '4.9',
        size: '14 MB',
        headline: 'TIVO SHOP တရားဝင် APK ကို ထည့်သွင်းပြီး ပိုမိုမြန်ဆန်စွာ အသုံးပြုပါ',
        mediaUrl: '',
        iconUrl: '/assets/images/tivo-logo.png?v=4518',
        apkUrl: '/api/v48/download-shop-apk',
        countdownSec: 5,
        maxPerDay: 2,
      },
      studio: {
        enabled: true,
        title: 'TIVO STUDIO Official App',
        developer: 'TIVO Official',
        category: 'Video & Live Tools',
        rating: '4.9',
        size: '15 MB',
        headline: 'TIVO STUDIO တရားဝင် APK ကို ထည့်သွင်းပြီး ဖုန်းဖြင့် HD Live လွှင့်ပါ',
        mediaUrl: '',
        iconUrl: '/assets/images/studio-logo.png?v=4518',
        apkUrl: '/api/v48/download-studio-apk',
        countdownSec: 5,
        maxPerDay: 2,
      },
    },
    suiteSessions: {},
    userNotifications: [],
    securityAlerts: [],       // { id, type, severity, actorId, actorName, title, detail, read, createdAt }
  };
}

let suiteState = null;
const ipCountryCache = new Map();

function loadSuiteState() {
  if (suiteState) return suiteState;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SUITE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(SUITE_FILE, 'utf8'));
      const base = defaultSuiteState();
      suiteState = { ...base, ...raw, settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) } };
      return suiteState;
    }
  } catch (_) {}
  suiteState = defaultSuiteState();
  saveSuiteState();
  return suiteState;
}

function saveSuiteState() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = SUITE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(suiteState, null, 2), 'utf8');
    fs.renameSync(tmp, SUITE_FILE);
  } catch (_) {}
}

function saveBase64File(dataUrl, prefix = 'file') {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return '';
  const m = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([\s\S]+)$/);
  if (!m) return '';
  const mime = m[1].toLowerCase();
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : mime.includes('mp4') ? 'mp4' : mime.includes('webm') ? 'webm' : 'jpg';
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const fname = `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  const full = path.join(UPLOAD_DIR, fname);
  fs.writeFileSync(full, Buffer.from(m[2], 'base64'));
  return `/uploads/suite/${fname}`;
}

const DEVICE_MARKETING_NAMES = {
  // Xiaomi / Redmi / POCO (Myanmar & ASEAN most common models)
  '23106RN0DA': 'Redmi 13C',
  '23100RN82L': 'Redmi 13C',
  '23108RN04Y': 'Redmi 13C',
  '2311DRN14I': 'Redmi 13C',
  '23124RN87I': 'Redmi 13C 5G',
  '23124RN87G': 'Redmi 13C 5G',
  '24040RN64Y': 'Redmi 13',
  '2404ARN45A': 'Redmi 13',
  '2409BRN2CG': 'Redmi 14C',
  '2409BRN2CA': 'Redmi 14C',
  '23053RN02A': 'Redmi 12',
  '23053RN02L': 'Redmi 12',
  '23053RN02Y': 'Redmi 12',
  '23076RN4BI': 'Redmi 12 5G',
  '22120RN86G': 'Redmi 12C',
  '22120RN86I': 'Redmi 12C',
  '2212ARNC4L': 'Redmi 12C',
  '23028RN4DG': 'Redmi A2',
  '23129RN51X': 'Redmi A3',
  '24049RN28L': 'Redmi A3x',
  '23129RAA4G': 'Redmi Note 13',
  '23124RA7EO': 'Redmi Note 13',
  '2312DRAABG': 'Redmi Note 13 5G',
  '23117RA68G': 'Redmi Note 13 Pro',
  '2312DRA50G': 'Redmi Note 13 Pro 5G',
  '23090RA98G': 'Redmi Note 13 Pro+ 5G',
  '23021RAAEG': 'Redmi Note 12',
  '23021RAA2Y': 'Redmi Note 12',
  '22101316G': 'Redmi Note 12 Pro 5G',
  '2201117TG': 'Redmi Note 11',
  '2201117TY': 'Redmi Note 11',
  '24094RAD4G': 'Redmi Note 14',
  '24090RA29G': 'Redmi Note 14 Pro',
  '2312FPCA6G': 'POCO X6 Pro 5G',
  '23122PCD1G': 'POCO X6 5G',
  '23113RKC6G': 'POCO F6 Pro',
  '24069PC21G': 'POCO F6',
  '2312BPC51H': 'POCO C65',
  '2409BPN69G': 'POCO C75',
  '22081283G': 'Redmi Pad',
  '23073RPBFG': 'Redmi Pad SE',
  '2405CRPFDG': 'Redmi Pad Pro',
  // HONOR / Huawei Tablets & Phones
  'NDL-L09': 'HONOR Pad X8a',
  'NDL-W09': 'HONOR Pad X8a',
  'ELN-W09': 'HONOR Pad X9',
  'ELN-L09': 'HONOR Pad X9',
  'HEY-W09': 'HONOR Pad 8',
  'HEY2-W09': 'HONOR Pad 9',
  'AGM3-W09': 'HONOR Pad X8',
  'AGM3-L09': 'HONOR Pad X8',
  'ROL-W00': 'HONOR Pad V8 Pro',
  'ALI-NX1': 'HONOR X9b 5G',
  'RMO-NX1': 'HONOR X9a 5G',
  'LLY-LX1': 'HONOR X8b',
  'CRT-LX1': 'HONOR X8a',
  'CLK-LX1': 'HONOR X7b',
  'RKY-LX1': 'HONOR X7a',
  'WKG-LX1': 'HONOR X6a',
  'JDY-LX1': 'HONOR X6b',
  'REA-NX9': 'HONOR 90',
  'ELI-NX9': 'HONOR 200',
  'ELP-NX9': 'HONOR 200 Pro',
  // Samsung Galaxy Phones & Tablets
  'SM-A055F': 'Samsung Galaxy A05',
  'SM-A057F': 'Samsung Galaxy A05s',
  'SM-A065F': 'Samsung Galaxy A06',
  'SM-A145F': 'Samsung Galaxy A14',
  'SM-A155F': 'Samsung Galaxy A15',
  'SM-A156E': 'Samsung Galaxy A15 5G',
  'SM-A165F': 'Samsung Galaxy A16',
  'SM-A256E': 'Samsung Galaxy A25 5G',
  'SM-A346E': 'Samsung Galaxy A34 5G',
  'SM-A356E': 'Samsung Galaxy A35 5G',
  'SM-A546E': 'Samsung Galaxy A54 5G',
  'SM-A556E': 'Samsung Galaxy A55 5G',
  'SM-S918B': 'Samsung Galaxy S23 Ultra',
  'SM-S928B': 'Samsung Galaxy S24 Ultra',
  'SM-S938B': 'Samsung Galaxy S25 Ultra',
  'SM-X110': 'Samsung Galaxy Tab A9',
  'SM-X210': 'Samsung Galaxy Tab A9+',
  'SM-X216B': 'Samsung Galaxy Tab A9+ 5G',
  // OPPO / realme / vivo
  'CPH2591': 'OPPO A18',
  'CPH2557': 'OPPO A38',
  'CPH2565': 'OPPO A58',
  'CPH2639': 'OPPO A60',
  'CPH2669': 'OPPO A3x',
  'CPH2525': 'OPPO Reno10 5G',
  'CPH2599': 'OPPO Reno11 5G',
  'CPH2625': 'OPPO Reno12 5G',
  'RMX3710': 'realme C55',
  'RMX3760': 'realme C53',
  'RMX3830': 'realme Note 50',
  'RMX3930': 'realme C61',
  'RMX3890': 'realme C67',
  'V2247': 'vivo Y02t',
  'V2302': 'vivo Y17s',
  'V2322': 'vivo Y27s',
  'V2336': 'vivo Y03',
  'V2338': 'vivo Y28',
  'V2327': 'vivo V30',
};

function normalizeDeviceBrand(rawM = '') {
  const m = String(rawM || '').replace(/^"+|"+$/g, '').trim();
  if (!m || /^K$/i.test(m) || /^wv$/i.test(m)) return '';
  const up = m.toUpperCase();
  if (DEVICE_MARKETING_NAMES[up]) return DEVICE_MARKETING_NAMES[up];
  // Match stripped prefix (e.g. "Xiaomi / Redmi 23106RN0DA" or "HONOR NDL-L09")
  const codeTok = up.split(/\s+/).pop();
  if (codeTok && DEVICE_MARKETING_NAMES[codeTok]) return DEVICE_MARKETING_NAMES[codeTok];
  for (const [code, label] of Object.entries(DEVICE_MARKETING_NAMES)) {
    if (up.includes(code)) return label;
  }
  if (/HONOR|^(HEY|ELN|AGM|RMO|ALI|BKL|REA|MGA|ANY|TFY|VNE|CMA|CLK|FNE|CRT|WKG|NDL|LLY|RKY|JDY|ELI|ELP)-/i.test(m)) {
    return /HONOR/i.test(m) ? m : `HONOR ${m}`;
  }
  if (/HUAWEI|^(ELS|ANA|NOH|ABR|JAD|CET|FOA|BAH|AGS|BTV|KOB|MED)-/i.test(m)) {
    return /HUAWEI/i.test(m) ? m : `HUAWEI ${m}`;
  }
  if (/^SM-/i.test(m)) return `Samsung ${m}`;
  if (/^CPH|^P[A-Z]{2}M/i.test(m)) return `OPPO ${m}`;
  if (/^V\d{4}|^PD\d{4}/i.test(m)) return `vivo ${m}`;
  if (/^RMX/i.test(m)) return `realme ${m}`;
  if (/^(2\d{5}|M\d{4})|Redmi|POCO|Xiaomi|Mi /i.test(m)) {
    return /Redmi|POCO|Xiaomi|Mi /i.test(m) ? m : `Redmi ${m}`;
  }
  if (/^Pixel/i.test(m)) return `Google ${m}`;
  if (/^IN\d{4}|^LE\d{4}|^NE\d{4}|OnePlus/i.test(m)) return /OnePlus/i.test(m) ? m : `OnePlus ${m}`;
  if (/^TECNO|^(BG|CK|CL|KJ|KL|LI)\d/i.test(m)) return /TECNO/i.test(m) ? m : `TECNO ${m}`;
  if (/^Infinix|^X6\d{3}/i.test(m)) return /Infinix/i.test(m) ? m : `Infinix ${m}`;
  return m;
}

function parseUserAgentDevice(ua = '', reqHeaders = {}) {
  const s = String(ua || '');
  const chModel = normalizeDeviceBrand(reqHeaders['sec-ch-ua-model'] || '');
  const chPlat = String(reqHeaders['sec-ch-ua-platform'] || '').replace(/^"+|"+$/g, '').trim();
  const chPlatVer = String(reqHeaders['sec-ch-ua-platform-version'] || '').replace(/^"+|"+$/g, '').trim();
  const chMobile = String(reqHeaders['sec-ch-ua-mobile'] || '').trim();

  let os = chPlat || 'Unknown OS';
  let model = chModel || 'Web Device';
  let browser = 'Browser';

  if (/Android/i.test(s) || /^Android$/i.test(chPlat)) {
    const v = (chPlatVer && chPlatVer !== '0.0.0' ? chPlatVer.split('.')[0] : '') || (s.match(/Android\s+([0-9.]+)/i) || [])[1] || '';
    os = v ? `Android ${v}` : 'Android';
    if (!chModel) {
      const dm = s.match(/Android[^;]*;\s*(?:[a-z]{2}(?:-[A-Z]{2})?;\s*)?([^;)]+?)(?:\s+Build\/|\))/i);
      const parsedM = dm ? normalizeDeviceBrand(dm[1]) : '';
      if (parsedM) model = parsedM;
      else model = (chMobile === '?0' || !/Mobile/i.test(s)) ? 'Android Tablet' : 'Android Phone';
    }
  } else if (/iPhone/i.test(s)) {
    const v = (s.match(/OS\s+([0-9_]+)/i) || [])[1]?.replace(/_/g, '.') || '';
    os = v ? `iOS ${v}` : 'iOS';
    model = 'Apple iPhone';
  } else if (/iPad/i.test(s)) {
    os = 'iPadOS';
    model = 'Apple iPad';
  } else if (/Windows NT/i.test(s) || /^Windows$/i.test(chPlat)) {
    os = 'Windows';
    model = chModel || 'Windows PC';
  } else if (/Mac OS X/i.test(s) || /^macOS$/i.test(chPlat)) {
    os = 'macOS';
    model = chModel || 'Mac Computer';
  } else if (/Linux/i.test(s)) {
    os = 'Linux';
    model = chModel || 'Linux PC';
  }

  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/OPR\//i.test(s)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(s)) browser = 'Samsung Internet';
  else if (/Chrome\//i.test(s)) browser = 'Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Safari\//i.test(s)) browser = 'Safari';

  return { model, os, browser };
}

function verifyActorPassword(actor, plainPw) {
  if (!actor || !plainPw) return false;
  const pw = String(plainPw);
  const stored = String(actor.passwordHash || actor.password || actor.passHash || '').trim();
  if (!stored) return false;
  if (stored === pw) return true;
  // bcrypt hash ($2a$, $2b$, $2y$)
  if (bcrypt && /^\$2[aby]\$/.test(stored)) {
    try { if (bcrypt.compareSync(pw, stored)) return true; } catch (_) {}
  }
  // salt:hash scrypt or sha256 formats
  if (stored.includes(':')) {
    const [salt, hash] = stored.split(':');
    try {
      const sc64 = crypto.scryptSync(pw, salt, 64).toString('hex');
      if (sc64 === hash) return true;
      const sc32 = crypto.scryptSync(pw, salt, 32).toString('hex');
      if (sc32 === hash) return true;
      const s256 = crypto.createHash('sha256').update(salt + pw).digest('hex');
      if (s256 === hash) return true;
      const s256b = crypto.createHash('sha256').update(pw + salt).digest('hex');
      if (s256b === hash) return true;
    } catch (_) {}
  }
  // raw sha256
  try {
    if (crypto.createHash('sha256').update(pw).digest('hex') === stored) return true;
  } catch (_) {}
  return false;
}

function getClientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || req.socket?.remoteAddress || '';
}

async function resolveCountryCode(req) {
  const hdrCode = String(
    req.headers['cf-ipcountry'] ||
    req.headers['x-vercel-ip-country'] ||
    req.headers['x-appengine-country'] ||
    req.headers['x-country-code'] || ''
  ).trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(hdrCode) && hdrCode !== 'XX' && hdrCode !== 'T1') return hdrCode;

  const ip = getClientIp(req).replace(/^::ffff:/, '');
  if (!ip || ip === '127.0.0.1' || ip === '::1' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) return 'LOCAL';
  const cached = ipCountryCache.get(ip);
  if (cached && Date.now() - cached.at < 3600000) return cached.cc;
  try {
    const ctrl = new AbortController();
    const tmr = setTimeout(() => ctrl.abort(), 1600);
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=country_code`, { signal: ctrl.signal });
    clearTimeout(tmr);
    if (r.ok) {
      const j = await r.json();
      const cc = String(j?.country_code || '').toUpperCase();
      if (/^[A-Z]{2}$/.test(cc)) {
        ipCountryCache.set(ip, { cc, at: Date.now() });
        return cc;
      }
    }
  } catch (_) {}
  return 'UNKNOWN';
}

function pushAlert(io, { type = 'system', severity = 'info', actorId = '', actorName = '', title, detail }) {
  const st = loadSuiteState();
  const item = {
    id: 'AL-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
    type, severity, actorId, actorName,
    title: String(title || '').slice(0, 120),
    detail: String(detail || '').slice(0, 320),
    read: false,
    createdAt: new Date().toISOString(),
  };
  st.securityAlerts.unshift(item);
  st.securityAlerts = st.securityAlerts.slice(0, 200);
  saveSuiteState();
  if (io) io.emit('suite:admin-alert', item);
  return item;
}

function isBlueMarkActive(actorId) {
  const st = loadSuiteState();
  const rec = st.blueMarks[actorId];
  if (!rec || !rec.active) return false;
  if (rec.expiresAt && new Date(rec.expiresAt).getTime() <= Date.now()) {
    rec.active = false;
    saveSuiteState();
    return false;
  }
  return true;
}

function getActiveBan(actorId) {
  const st = loadSuiteState();
  const b = st.bans[actorId];
  if (!b) return null;
  if (!b.permanent && b.until && new Date(b.until).getTime() <= Date.now()) {
    delete st.bans[actorId];
    saveSuiteState();
    return null;
  }
  return b;
}

function createGeoBlockMiddleware() {
  return async (req, res, next) => {
    try {
      res.setHeader('Accept-CH', 'Sec-CH-UA-Model, Sec-CH-UA-Platform, Sec-CH-UA-Platform-Version, Sec-CH-UA-Mobile');
      res.setHeader('Critical-CH', 'Sec-CH-UA-Model, Sec-CH-UA-Platform');
      const p = String(req.path || '');
      if (
        p.startsWith('/admin') ||
        p.startsWith('/api/admin') ||
        p.startsWith('/api/suite/admin') ||
        p.startsWith('/api/about') ||
        p.startsWith('/assets/') ||
        p.startsWith('/css/') ||
        p.startsWith('/js/') ||
        p.startsWith('/uploads/') ||
        p === '/sw.js'
      ) return next();

      const st = loadSuiteState();
      const s = st.settings || {};
      const isStPath = p.startsWith('/studio') || p.startsWith('/api/studio') || p.startsWith('/api/suite/studio');
      const blockedList = new Set();
      if (s.geoBlockEnabled && Array.isArray(s.blockedCountries)) s.blockedCountries.forEach((c) => blockedList.add(c));
      if (isStPath && s.geoBlockStudioEnabled && Array.isArray(s.blockedCountriesStudio)) s.blockedCountriesStudio.forEach((c) => blockedList.add(c));
      if (!isStPath && s.geoBlockShopEnabled && Array.isArray(s.blockedCountriesShop)) s.blockedCountriesShop.forEach((c) => blockedList.add(c));
      if (!blockedList.size) return next();
      const cc = await resolveCountryCode(req);
      if (blockedList.has(cc)) {
        if (p.startsWith('/api/')) {
          return res.status(451).json({
            ok: false,
            geoBlocked: true,
            country: cc,
            error: `သင့်ဒေသ (${cc}) တွင် ဤဝန်ဆောင်မှုကို အသုံးပြုခွင့် ကန့်သတ်ထားပါသည်။`,
          });
        }
        return res.status(451).send(`<!DOCTYPE html><html lang="my"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Regional Restriction — TIVO</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#070D19;color:#F8FAFC;font-family:system-ui,-apple-system,sans-serif;padding:20px}.box{max-width:440px;width:100%;background:#0F182B;border:1px solid rgba(239,68,68,.42);border-radius:18px;padding:26px;text-align:center;box-shadow:0 18px 40px rgba(0,0,0,.55)}h1{margin:0 0 10px;font-size:20px;color:#FCA5A5}p{margin:0;font-size:13.5px;line-height:1.65;color:#CBD5E1}.code{display:inline-block;margin-top:14px;padding:5px 12px;border-radius:999px;background:rgba(239,68,68,.18);color:#FCA5A5;font-size:12px;font-weight:700}</style></head><body><div class="box"><h1>ဒေသအလိုက် ကန့်သတ်ထားပါသည်</h1><p>လက်ရှိ သင်ဝင်ရောက်နေသော နိုင်ငံ/ဒေသတွင် TIVO ဝန်ဆောင်မှုကို အသုံးပြုခွင့် ယာယီကန့်သတ်ထားပါသည်။</p><span class="code">Region Code: ${cc} • HTTP 451</span></div></body></html>`);
      }
    } catch (_) {}
    next();
  };
}

function mountTivoSuiteEngine(ctx = {}) {
  const { app, io, getCoreState, saveCoreState, verifyAdminPin, requireAdminMiddleware, resolveShopUser, resolveStudioAccount } = ctx;
  if (!app || app._tivoSuiteMounted) return;
  app._tivoSuiteMounted = true;
  loadSuiteState();

  const core = () => (typeof getCoreState === 'function' ? (getCoreState() || {}) : {});
  const persistCore = () => { try { if (typeof saveCoreState === 'function') saveCoreState(); } catch (_) {} };

  const getShopUsers = () => {
    const c = core();
    if (Array.isArray(c.users)) return c.users;
    if (c.users && typeof c.users === 'object') return Object.values(c.users);
    return [];
  };
  const getStudioAccounts = () => {
    const c = core();
    if (Array.isArray(c.studioAccounts)) return c.studioAccounts;
    if (c.studioAccounts && typeof c.studioAccounts === 'object') return Object.values(c.studioAccounts);
    return [];
  };

  const findShopUserByIdOrEmail = (ident) => {
    const q = String(ident || '').trim().toLowerCase();
    if (!q) return null;
    return getShopUsers().find((u) =>
      String(u.userId || u.id || '').toLowerCase() === q ||
      String(u.email || '').toLowerCase() === q ||
      String(u.phone || '').toLowerCase() === q
    ) || null;
  };

  const findStudioByIdOrEmail = (ident) => {
    const q = String(ident || '').trim().toLowerCase();
    if (!q) return null;
    return getStudioAccounts().find((a) =>
      String(a.studioId || a.id || '').toLowerCase() === q ||
      String(a.email || '').toLowerCase() === q ||
      String(a.handle || '').toLowerCase() === q
    ) || null;
  };

  const getUserBalance = (u) => Number(u?.balance ?? u?.walletBalance ?? u?.wallet ?? u?.mmkBalance ?? 0);
  const setUserBalance = (u, nextVal) => {
    const val = Math.max(0, Math.round(Number(nextVal || 0)));
    if ('balance' in u) u.balance = val;
    if ('walletBalance' in u) u.walletBalance = val;
    if (!('balance' in u) && !('walletBalance' in u)) u.balance = val;
    persistCore();
  };

  
  const extractReqToken = (req) => {
    let tok = String(req?.headers?.authorization || req?.headers?.['x-auth-token'] || req?.headers?.['x-user-token'] || req?.headers?.['x-studio-token'] || '').replace(/^Bearer\s+/i, '').trim();
    if (!tok && req?.headers?.cookie) {
      const cm = String(req.headers.cookie).match(/(?:^|;\s*)(?:tivo_studio_token|tivo_token|tcg_token|token|session)=([^;]+)/i);
      if (cm) tok = decodeURIComponent(cm[1]);
    }
    return tok;
  };

  const issueSuiteSession = (actorType, actorId, token) => {
    const st = loadSuiteState();
    st.suiteSessions = st.suiteSessions && typeof st.suiteSessions === 'object' ? st.suiteSessions : {};
    st.suiteSessions[token] = { actorType, actorId: String(actorId), createdAt: Date.now() };
    // Prune oldest if > 4000 sessions
    const keys = Object.keys(st.suiteSessions);
    if (keys.length > 4000) {
      keys.slice(0, keys.length - 3000).forEach((k) => { delete st.suiteSessions[k]; });
    }
    saveSuiteState();
  };

  const resolveFromSuiteSessions = (req, expectedType) => {
    const tok = extractReqToken(req);
    if (!tok) return null;
    const st = loadSuiteState();
    const rec = st.suiteSessions && st.suiteSessions[tok];
    if (!rec || rec.actorType !== expectedType) return null;
    return expectedType === 'studio' ? findStudioByIdOrEmail(rec.actorId) : findShopUserByIdOrEmail(rec.actorId);
  };

  // Expose global bridges so native server.js getAuthUser & getAuthStudioAccount ALWAYS accept our tokens!
  global.__tivoResolveSuiteUser = (req) => resolveFromSuiteSessions(req, 'shop');
  global.__tivoResolveSuiteStudio = (req) => resolveFromSuiteSessions(req, 'studio');

  const authShop = (req) => {
    try { if (typeof resolveShopUser === 'function') { const u = resolveShopUser(req); if (u) return u; } } catch (_) {}
    let auth = String(req.headers.authorization || req.headers['x-auth-token'] || req.headers['x-user-token'] || '').replace(/^Bearer\s+/i, '').trim();
    if (!auth && req.headers.cookie) {
      const cm = String(req.headers.cookie).match(/(?:^|;\s*)(?:tivo_token|tcg_token|token|session)=([^;]+)/i);
      if (cm) auth = decodeURIComponent(cm[1]);
    }
    if (!auth) return null;
    const c = core();
    if (c.sessions && c.sessions[auth]) {
      const sid = c.sessions[auth].userId || c.sessions[auth];
      const u = findShopUserByIdOrEmail(sid);
      if (u) return u;
    }
    const hit = getShopUsers().find((u) => u.token === auth || u.sessionToken === auth) || null;
    return hit || resolveFromSuiteSessions(req, 'shop');
  };

  const authStudio = (req) => {
    try { if (typeof resolveStudioAccount === 'function') { const a = resolveStudioAccount(req); if (a) return a; } } catch (_) {}
    const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!auth) return null;
    const c = core();
    if (c.studioSessions && c.studioSessions[auth]) {
      const sid = c.studioSessions[auth].studioId || c.studioSessions[auth];
      const a = findStudioByIdOrEmail(sid);
      if (a) return a;
    }
    const hit = getStudioAccounts().find((a) => a.token === auth || a.sessionToken === auth) || null;
    return hit || resolveFromSuiteSessions(req, 'studio');
  };

  const requireAdmin = (req, res, next) => {
    // 1. Direct PIN header/query check (always accepted when matched)
    const pin = String(req.headers['x-admin-pin'] || req.query.pin || '').trim();
    const c = core();
    const expected = String(c.adminPin || process.env.ADMIN_PIN || '250907');
    if (pin) {
      if (typeof verifyAdminPin === 'function' ? verifyAdminPin(pin) : (pin === expected)) return next();
    }
    // 2. Delegate to server.js native requireAdmin middleware (supports adminToken / Bearer / x-admin-token / sessions!)
    if (typeof requireAdminMiddleware === 'function') {
      return requireAdminMiddleware(req, res, next);
    }
    // 3. Fallback admin session token check in core state
    const tok = String(req.headers['x-admin-token'] || req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (tok && c.adminSessions && c.adminSessions[tok]) return next();
    if (tok && c.adminTokens && (Array.isArray(c.adminTokens) ? c.adminTokens.includes(tok) : c.adminTokens[tok])) return next();
    return res.status(401).json({ ok: false, error: 'စီမံခန့်ခွဲမှု ဝင်ရောက်ခွင့် လိုအပ်ပါသည်' });
  };

  const getLinkedShopForStudio = (sa) => {
    if (!sa) return null;
    const st = loadSuiteState();
    const sid = String(sa.studioId || sa.id || '');
    const linkRec = st.studioLinks[sid];
    if (linkRec?.shopUserId) {
      const u = findShopUserByIdOrEmail(linkRec.shopUserId);
      if (u) return u;
    }
    if (sa.linkedShopUserId || sa.tivoUserId) {
      const u = findShopUserByIdOrEmail(sa.linkedShopUserId || sa.tivoUserId);
      if (u) return u;
    }
    if (sa.loginProvider === 'tivo_shop' && sa.email) {
      const u = findShopUserByIdOrEmail(sa.email);
      if (u) return u;
    }
    return null;
  };

  
  const pushUserNotification = ({ targetPlatform = 'all', targetActorId = '', type = 'system', severity = 'info', title, message }) => {
    const st = loadSuiteState();
    st.userNotifications = Array.isArray(st.userNotifications) ? st.userNotifications : [];
    const item = {
      id: 'NTF-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      targetPlatform: ['shop', 'studio', 'all'].includes(targetPlatform) ? targetPlatform : 'all',
      targetActorId: String(targetActorId || '').trim(),
      type, severity: ['info', 'success', 'danger'].includes(severity) ? severity : 'info',
      title: String(title || '').slice(0, 110),
      message: String(message || '').slice(0, 340),
      readBy: [],
      createdAt: new Date().toISOString(),
    };
    st.userNotifications.unshift(item);
    st.userNotifications = st.userNotifications.slice(0, 250);
    saveSuiteState();
    if (io) io.emit('suite:notification', item);
    return item;
  };

  const creditGiftToCreator = (order) => {
    const st = loadSuiteState();
    const sid = String(order.studioId || '');
    if (!sid) return;
    if (!st.creatorWallets[sid]) st.creatorWallets[sid] = { availableMmk: 0, totalGiftMmk: 0, totalWithdrawnMmk: 0 };
    st.creatorWallets[sid].availableMmk += Number(order.amountMmk || 0);
    st.creatorWallets[sid].totalGiftMmk += Number(order.amountMmk || 0);
    saveSuiteState();
    if (io) {
      io.emit('suite:live-gift', {
        id: order.id,
        kind: order.kind,
        roomId: order.roomId,
        studioId: sid,
        senderId: order.senderId,
        senderName: order.senderName,
        senderAvatar: order.senderAvatar,
        giftName: order.giftName,
        amountMmk: order.amountMmk,
        message: order.message,
        durationSec: order.durationSec || 6,
        ttsText: `${order.senderName} က ${order.giftName} ပေးလိုက်ပါသည်${order.message ? '။ ' + order.message : ''}`,
      });
    }
  };

  // =========================================================================
  // 1. PUBLIC CONFIG, LIVE GIFT CATALOG & TAP-TO-HEART
  // =========================================================================
  app.get('/api/suite/public-config', (req, res) => {
    const st = loadSuiteState();
    const sid = String(req.query.studioId || '').trim();
    const gcfg = sid ? (st.studioGiftConfigs[sid] || null) : null;
    const hasDiamond = Boolean(st.settings.allowDiamondUcGifts && gcfg && gcfg.acceptGameGifts && String(gcfg.gameId || '').trim().length >= 4);
    const banks = Array.isArray(core().banks) ? core().banks : (Array.isArray(core().paymentMethods) ? core().paymentMethods : []);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      settings: {
        requireLinkedShopForLive: st.settings.requireLinkedShopForLive,
        allowLiveStreaming: st.settings.allowLiveStreaming,
        allowDiamondUcGifts: st.settings.allowDiamondUcGifts,
        allowGiftTtsVoice: st.settings.allowGiftTtsVoice,
        blueMarkFreeTrialEnabled: st.settings.blueMarkFreeTrialEnabled,
        blueMarkTrialDays: st.settings.blueMarkTrialDays,
        blueMarkMonthlyPriceMmk: st.settings.blueMarkMonthlyPriceMmk,
        blueMarkMinAge: st.settings.blueMarkMinAge,
        giftExchangeRatePercent: st.settings.giftExchangeRatePercent,
        giftExchangeMinMmk: st.settings.giftExchangeMinMmk,
        withdrawMinMmk: st.settings.withdrawMinMmk,
        withdrawFeePercent: st.settings.withdrawFeePercent,
        aiEnabledShop: st.settings.aiEnabledShop !== false,
        aiEnabledStudio: st.settings.aiEnabledStudio !== false,
        seasonMode: st.settings.seasonMode || 'auto',
        seasonMonth: Number(st.settings.seasonMonth || (new Date().getMonth() + 1)),
        seasonShopEnabled: st.settings.seasonShopEnabled !== false,
        seasonStudioEnabled: st.settings.seasonStudioEnabled !== false,
      },
      ads: st.ads || {},
      giftCatalog: st.giftCatalog,
      diamondEnabled: hasDiamond,
      diamondGame: hasDiamond ? gcfg.game : '',
      diamondPacks: hasDiamond ? st.diamondPacks.filter((p) => !gcfg.game || p.game === gcfg.game) : [],
      banks,
    });
  });

  app.post('/api/suite/live/heart', (req, res) => {
    const st = loadSuiteState();
    const roomId = String(req.body?.roomId || req.body?.studioId || 'main').trim();
    const delta = Math.max(1, Math.min(20, Number(req.body?.count || 1)));
    st.liveHearts[roomId] = Number(st.liveHearts[roomId] || 0) + delta;
    saveSuiteState();
    if (io) io.emit('suite:live-heart', { roomId, totalHearts: st.liveHearts[roomId], delta });
    res.json({ ok: true, totalHearts: st.liveHearts[roomId] });
  });

  // =========================================================================
  // 2. SEND GIFT OR DIAMOND (WALLET OR DIRECT BANK SLIP + CHARACTER LIMIT + TTS)
  // =========================================================================
  app.post('/api/suite/live/send-gift', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req);
    if (!u) return res.status(401).json({ ok: false, error: 'လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် ဝင်ပါ' });
    const uid = String(u.userId || u.id || '');
    const ban = getActiveBan(uid);
    if (ban) return res.status(403).json({ ok: false, error: `အကောင့်ကန့်သတ်ထားပါသည်: ${ban.reason || ''}` });

    const b = req.body || {};
    const studioId = String(b.studioId || '').trim();
    const roomId = String(b.roomId || studioId || 'main').trim();
    const kind = b.kind === 'diamond' ? 'diamond' : 'gift';

    // Check if streamer blocked this viewer
    const blkList = st.blockedViewers[studioId] || [];
    if (blkList.some((x) => String(x.userId) === uid)) {
      return res.status(403).json({ ok: false, error: 'ဤတိုက်ရိုက်ခန်းတွင် ပါဝင်ခွင့် ပိတ်ထားပါသည်' });
    }

    let item = null;
    let gameInfo = null;
    if (kind === 'diamond') {
      const gcfg = st.studioGiftConfigs[studioId];
      if (!st.settings.allowDiamondUcGifts || !gcfg || !gcfg.acceptGameGifts || !String(gcfg.gameId || '').trim()) {
        return res.status(400).json({ ok: false, error: 'တိုက်ရိုက်လွှင့်သူဘက်မှ ဂိမ်း ID ထည့်မထားသောကြောင့် စိန်လက်ဆောင် ပေး၍မရသေးပါ' });
      }
      item = st.diamondPacks.find((p) => p.id === b.giftId);
      if (!item) return res.status(400).json({ ok: false, error: 'စိန်ပမာဏ ရွေးချယ်ပါ' });
      gameInfo = { game: gcfg.game, gameId: gcfg.gameId, serverId: gcfg.serverId || '' };
    } else {
      item = st.giftCatalog.find((g) => g.id === b.giftId);
      if (!item) return res.status(400).json({ ok: false, error: 'လက်ဆောင် ရွေးချယ်ပါ' });
    }

    const maxChars = Number(item.maxChars || 40);
    const rawMsg = String(b.message || '').trim();
    if (rawMsg.length > maxChars) {
      return res.status(400).json({ ok: false, error: `ဤလက်ဆောင်အတွက် မှတ်ချက် စာလုံး ${maxChars} လုံးအထိသာ ရေးနိုင်ပါသည်` });
    }

    const paymentMethod = b.paymentMethod === 'bank' ? 'bank' : 'wallet';
    const amountMmk = Number(item.priceMmk || 0);
    const sa = findStudioByIdOrEmail(studioId);
    let slipUrl = '', bankName = '', txId = '';
    let status = 'APPROVED';

    if (paymentMethod === 'wallet') {
      const curBal = getUserBalance(u);
      if (curBal < amountMmk) {
        return res.status(400).json({ ok: false, error: `TIVO SHOP Wallet လက်ကျန် မလုံလောက်ပါ (လက်ကျန် ${curBal.toLocaleString()} MMK)` });
      }
      setUserBalance(u, curBal - amountMmk);
    } else {
      bankName = String(b.bankName || '').trim();
      txId = String(b.txId || '').trim();
      slipUrl = saveBase64File(b.slipBase64, 'gslip');
      if (!bankName || !txId) return res.status(400).json({ ok: false, error: 'ဘဏ်အမည်နှင့် ငွေလွှဲနံပါတ် (TX ID) ထည့်ပါ' });
      status = st.settings.autoApproveGiftBankSlip ? 'APPROVED' : 'PENDING';
    }

    const order = {
      id: 'GFT-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      kind, roomId, studioId,
      studioName: sa?.channelName || sa?.name || studioId || 'Creator',
      senderId: uid,
      senderName: u.name || u.username || uid,
      senderAvatar: u.avatar || '/assets/images/tivo-logo.png',
      giftId: item.id,
      giftName: kind === 'diamond' ? `${item.game} ${item.label}` : `${item.labelMy} (${item.name})`,
      amountMmk,
      message: rawMsg,
      durationSec: item.durationSec || 6,
      paymentMethod, bankName, txId, slipUrl, gameInfo,
      status,
      createdAt: new Date().toISOString(),
    };
    st.giftOrders.unshift(order);
    st.giftOrders = st.giftOrders.slice(0, 500);
    saveSuiteState();

    if (status === 'APPROVED') {
      creditGiftToCreator(order);
    } else {
      pushAlert(io, {
        type: 'gift_slip', severity: 'info', actorId: uid, actorName: order.senderName,
        title: `လက်ဆောင် ဘဏ်စလစ်အသစ် (${amountMmk.toLocaleString()} MMK)`,
        detail: `${order.senderName} → ${order.giftName} (${bankName} • TX: ${txId})`,
      });
    }

    res.json({
      ok: true,
      order,
      newBalance: getUserBalance(u),
      message: status === 'APPROVED' ? 'လက်ဆောင် ပေးပို့ပြီးပါပြီ' : 'ဘဏ်စလစ် တင်သွင်းပြီးပါပြီ။ စစ်ဆေးအတည်ပြုပြီးသည်နှင့် Live တွင် ပေါ်လာပါမည်။',
    });
  });

  // =========================================================================
  // 3. STUDIO LINKING, GIFT CONFIG, FINANCE, EXCHANGE & BANK WITHDRAWAL
  // =========================================================================
  app.get('/api/suite/studio/me', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    const linkedShop = getLinkedShopForStudio(sa);
    const wallet = st.creatorWallets[sid] || { availableMmk: 0, totalGiftMmk: 0, totalWithdrawnMmk: 0 };
    const myVids = st.videos.filter((v) => v.studioId === sid);
    const totalVideoHearts = myVids.reduce((a, v) => a + (v.likes?.length || 0), 0) + Number(st.liveHearts[sid] || 0);
    const followers = st.follows.filter((f) => f.targetId === sid);
    const following = st.follows.filter((f) => f.followerId === sid);
    const bm = st.blueMarks[sid] || null;
    const bmActive = isBlueMarkActive(sid);
    const canGoLivePublicly = Boolean(st.settings.allowLiveStreaming && (!st.settings.requireLinkedShopForLive || linkedShop));

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      studioId: sid,
      channelName: sa.channelName || sa.name || 'TIVO Creator',
      email: sa.email || '',
      hasPassword: Boolean(sa.passwordHash || sa.password || sa.passHash),
      avatar: sa.avatar || '/assets/images/studio-logo.png',
      verified: bmActive,
      blueMarkPending: st.blueMarkApps.some((a) => a.actorId === sid && a.status === 'PENDING'),
      blueMark: bm,
      linkedShop: linkedShop ? { userId: linkedShop.userId || linkedShop.id, name: linkedShop.name, email: linkedShop.email, walletBalanceMmk: getUserBalance(linkedShop) } : null,
      canGoLivePublicly,
      requireLinkedShopForLive: st.settings.requireLinkedShopForLive,
      giftConfig: st.studioGiftConfigs[sid] || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' },
      wallet,
      stats: { videoHearts: totalVideoHearts, followers: followers.length, following: following.length, videos: myVids.length },
      followersList: followers.slice(0, 100).map((f) => ({
        ...f,
        followedBack: st.follows.some((x) => x.followerId === sid && x.targetId === f.followerId),
      })),
      blockedViewers: st.blockedViewers[sid] || [],
      exchanges: st.exchanges.filter((e) => e.studioId === sid).slice(0, 30),
      withdrawals: st.withdrawals.filter((w) => w.actorId === sid || (linkedShop && w.shopUserId === (linkedShop.userId || linkedShop.id))).slice(0, 30),
      settings: {
        giftExchangeRatePercent: st.settings.giftExchangeRatePercent,
        giftExchangeMinMmk: st.settings.giftExchangeMinMmk,
        withdrawMinMmk: st.settings.withdrawMinMmk,
        withdrawFeePercent: st.settings.withdrawFeePercent,
        aiEnabledShop: st.settings.aiEnabledShop !== false,
        aiEnabledStudio: st.settings.aiEnabledStudio !== false,
        seasonMode: st.settings.seasonMode || 'auto',
        seasonMonth: Number(st.settings.seasonMonth || (new Date().getMonth() + 1)),
        seasonShopEnabled: st.settings.seasonShopEnabled !== false,
        seasonStudioEnabled: st.settings.seasonStudioEnabled !== false,
      },
      ads: st.ads || {},
      devices: (st.devices[sid] || []).filter((d) => !d.blocked),
      activeDeviceCount: (st.devices[sid] || []).filter((d) => !d.blocked).length,
      twoDeviceWarning: Boolean(st.settings.strictTwoDeviceSecurity && (st.devices[sid] || []).filter((d) => !d.blocked).length >= 2),
      ban: getActiveBan(sid),
    });
  });

  app.post('/api/suite/studio/link-shop', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const ident = String(req.body?.shopIdentifier || '').trim();
    if (!ident) return res.status(400).json({ ok: false, error: 'TIVO SHOP TV-ID သို့မဟုတ် Gmail ထည့်ပါ' });
    const u = findShopUserByIdOrEmail(ident);
    if (!u) return res.status(404).json({ ok: false, error: 'ထို TIVO SHOP အကောင့်ကို ရှာမတွေ့ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    const uid = String(u.userId || u.id || '');
    st.studioLinks[sid] = { shopUserId: uid, shopName: u.name || uid, linkedAt: new Date().toISOString() };
    sa.linkedShopUserId = uid;
    persistCore();
    saveSuiteState();
    res.json({ ok: true, linkedShop: { userId: uid, name: u.name, walletBalanceMmk: getUserBalance(u) }, message: `TIVO SHOP (${uid}) နှင့် အောင်မြင်စွာ ချိတ်ဆက်ပြီးပါပြီ` });
  });

  app.post('/api/suite/studio/gift-config', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    const b = req.body || {};
    const gameId = String(b.gameId || '').trim();
    const acceptGameGifts = Boolean(b.acceptGameGifts && gameId.length >= 4);
    st.studioGiftConfigs[sid] = {
      acceptGameGifts,
      game: ['MLBB', 'PUBG', 'Free Fire'].includes(b.game) ? b.game : 'MLBB',
      gameId,
      serverId: String(b.serverId || '').trim(),
    };
    saveSuiteState();
    res.json({ ok: true, giftConfig: st.studioGiftConfigs[sid] });
  });

  app.post('/api/suite/studio/exchange', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    const linkedShop = getLinkedShopForStudio(sa);
    if (!linkedShop) return res.status(400).json({ ok: false, error: 'လက်ဆောင်လဲလှယ်ရန် TIVO SHOP အကောင့် အရင်ချိတ်ဆက်ပါ' });

    const amount = Math.round(Number(req.body?.amountMmk || 0));
    const min = Number(st.settings.giftExchangeMinMmk || 1000);
    if (amount < min) return res.status(400).json({ ok: false, error: `အနည်းဆုံး ${min.toLocaleString()} MMK မှ စတင်လဲလှယ်နိုင်ပါသည်` });

    const w = st.creatorWallets[sid] || { availableMmk: 0, totalGiftMmk: 0, totalWithdrawnMmk: 0 };
    if (w.availableMmk < amount) return res.status(400).json({ ok: false, error: 'လဲလှယ်နိုင်သော လက်ဆောင်လက်ကျန် မလုံလောက်ပါ' });

    const rate = Math.max(50, Math.min(100, Number(st.settings.giftExchangeRatePercent || 90)));
    const netMmk = Math.round((amount * rate) / 100);
    w.availableMmk -= amount;
    st.creatorWallets[sid] = w;

    const uid = String(linkedShop.userId || linkedShop.id || '');
    const auto = Boolean(st.settings.autoApproveGiftExchange);
    const rec = {
      id: 'EX-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      studioId: sid, channelName: sa.channelName || sa.name || sid,
      shopUserId: uid, grossMmk: amount, ratePercent: rate, netMmk,
      status: auto ? 'APPROVED' : 'PENDING',
      createdAt: new Date().toISOString(),
    };
    st.exchanges.unshift(rec);
    if (auto) {
      setUserBalance(linkedShop, getUserBalance(linkedShop) + netMmk);
    } else {
      pushAlert(io, {
        type: 'exchange', severity: 'info', actorId: sid, actorName: rec.channelName,
        title: `လက်ဆောင်ငွေလဲလှယ်မှု (${netMmk.toLocaleString()} MMK)`,
        detail: `${rec.channelName} → ${uid}`,
      });
    }
    saveSuiteState();
    res.json({ ok: true, exchange: rec, message: auto ? `TIVO SHOP Wallet ထဲသို့ ${netMmk.toLocaleString()} MMK ထည့်သွင်းပြီးပါပြီ` : 'လဲလှယ်လွှာ တင်သွင်းပြီးပါပြီ' });
  });

  app.post('/api/suite/wallet/withdraw', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    let u = authShop(req);
    let actorType = 'shop', actorId = '';
    if (!u && sa) {
      u = getLinkedShopForStudio(sa);
      actorType = 'studio';
      actorId = String(sa.studioId || sa.id || '');
    }
    if (!u) return res.status(401).json({ ok: false, error: 'ဘဏ်ငွေထုတ်ရန် TIVO SHOP အကောင့် ဝင်ပါ သို့မဟုတ် ချိတ်ဆက်ပါ' });
    const uid = String(u.userId || u.id || '');
    if (!actorId) actorId = uid;

    const b = req.body || {};
    const grossMmk = Math.round(Number(b.amountMmk || 0));
    const min = Number(st.settings.withdrawMinMmk || 10000);
    if (grossMmk < min) return res.status(400).json({ ok: false, error: `အနည်းဆုံး ${min.toLocaleString()} MMK မှ ထုတ်ယူနိုင်ပါသည်` });
    const curBal = getUserBalance(u);
    if (curBal < grossMmk) return res.status(400).json({ ok: false, error: `TIVO SHOP Wallet လက်ကျန် မလုံလောက်ပါ (${curBal.toLocaleString()} MMK)` });

    const bankName = String(b.bankName || '').trim();
    const accountName = String(b.accountName || '').trim();
    const accountNumber = String(b.accountNumber || '').trim();
    if (!bankName || !accountName || !accountNumber) return res.status(400).json({ ok: false, error: 'ဘဏ်အမည်၊ အကောင့်ပိုင်ရှင်နှင့် ဖုန်း/ဘဏ်နံပါတ် အပြည့်အစုံ ထည့်ပါ' });

    const feePercent = Math.max(0, Math.min(30, Number(st.settings.withdrawFeePercent || 5)));
    const netMmk = Math.round(grossMmk * (1 - feePercent / 100));
    setUserBalance(u, curBal - grossMmk);

    const auto = Boolean(st.settings.autoApproveBankWithdraw);
    const rec = {
      id: 'WD-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      actorId, actorType, shopUserId: uid, userName: u.name || uid,
      grossMmk, feePercent, netMmk, bankName, accountName, accountNumber,
      status: auto ? 'PAID' : 'PENDING',
      createdAt: new Date().toISOString(),
    };
    st.withdrawals.unshift(rec);
    saveSuiteState();
    pushAlert(io, {
      type: 'withdraw', severity: 'info', actorId, actorName: rec.userName,
      title: `ဘဏ်ငွေထုတ်လွှာအသစ် (${netMmk.toLocaleString()} MMK)`,
      detail: `${rec.userName} • ${bankName} (${accountNumber}) — ${rec.status}`,
    });
    res.json({ ok: true, withdrawal: rec, newBalance: getUserBalance(u), message: auto ? 'ဘဏ်ငွေထုတ်မှု အတည်ပြုပြီးပါပြီ' : 'ဘဏ်ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ' });
  });

  // =========================================================================
  // 4. SOCIAL STATS (FOLLOW / FOLLOW BACK) & YOUTUBE-STYLE HIGHLIGHTS
  // =========================================================================
  app.get('/api/suite/shop/me', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req);
    if (!u) return res.status(401).json({ ok: false, error: 'အကောင့် ဝင်ပါ' });
    const uid = String(u.userId || u.id || '');
    const followers = st.follows.filter((f) => f.targetId === uid);
    const following = st.follows.filter((f) => f.followerId === uid);
    const myLikes = st.videos.reduce((a, v) => a + (v.likes?.includes(uid) ? 1 : 0), 0);
    const linkedStudio = getStudioAccounts().find((sa) => (st.studioLinks[sa.studioId || sa.id]?.shopUserId === uid) || sa.linkedShopUserId === uid);
    const myVideos = linkedStudio ? st.videos.filter((v) => v.studioId === (linkedStudio.studioId || linkedStudio.id)).length : 0;
    const bmActive = isBlueMarkActive(uid);
    const ban = getActiveBan(uid);
    const myReports = st.reports.filter((r) => r.reporterId === uid || r.targetId === uid).slice(0, 20);
    const myWithdrawals = st.withdrawals.filter((w) => w.shopUserId === uid).slice(0, 20);
    const myDevices = (st.devices[uid] || []).filter((d) => !d.blocked);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      userId: uid,
      name: u.name || uid,
      email: u.email || '',
      avatar: u.avatar || '/assets/images/tivo-logo.png',
      hasPassword: Boolean(u.passwordHash || u.password || u.passHash),
      walletBalanceMmk: getUserBalance(u),
      verified: bmActive,
      blueMarkPending: st.blueMarkApps.some((a) => a.actorId === uid && a.status === 'PENDING'),
      blueMark: st.blueMarks[uid] || null,
      stats: { followers: followers.length, following: following.length, likes: myLikes, videos: myVideos },
      ban,
      reports: myReports,
      withdrawals: myWithdrawals,
      activeDeviceCount: myDevices.length,
      twoDeviceWarning: Boolean(st.settings.strictTwoDeviceSecurity && myDevices.length >= 2),
      devices: myDevices,
    });
  });

  app.post('/api/suite/follow', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req), sa = authStudio(req);
    if (!u && !sa) return res.status(401).json({ ok: false, error: 'အကောင့် ဝင်ပါ' });
    const followerId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);
    const followerName = sa ? (sa.channelName || sa.name || followerId) : (u.name || followerId);
    const followerAvatar = (sa?.avatar || u?.avatar || '/assets/images/tivo-logo.png');
    const targetId = String(req.body?.targetId || '').trim();
    if (!targetId || targetId === followerId) return res.status(400).json({ ok: false, error: 'Target ID မမှန်ပါ' });

    const idx = st.follows.findIndex((f) => f.followerId === followerId && f.targetId === targetId);
    let following = false;
    if (idx > -1) {
      st.follows.splice(idx, 1);
    } else {
      st.follows.unshift({ followerId, followerName, followerAvatar, targetId, targetType: targetId.startsWith('ST-') ? 'studio' : 'shop', createdAt: new Date().toISOString() });
      following = true;
    }
    saveSuiteState();
    res.json({ ok: true, following, followersCount: st.follows.filter((f) => f.targetId === targetId).length });
  });

  app.get('/api/suite/videos', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req), sa = authStudio(req);
    const viewerId = sa ? String(sa.studioId || sa.id) : (u ? String(u.userId || u.id) : '');
    const list = st.videos.slice(0, 60).map((v) => ({
      ...v,
      verified: isBlueMarkActive(v.studioId),
      likesCount: (v.likes || []).length,
      likedByMe: Boolean(viewerId && (v.likes || []).includes(viewerId)),
      followingCreator: Boolean(viewerId && st.follows.some((f) => f.followerId === viewerId && f.targetId === v.studioId)),
      followersCount: st.follows.filter((f) => f.targetId === v.studioId).length,
    }));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, videos: list });
  });

  app.post('/api/suite/studio/videos', (req, res) => {
    const st = loadSuiteState();
    if (!st.settings.allowVideoUploads) return res.status(403).json({ ok: false, error: 'ဗီဒီယိုတင်ခွင့် ယာယီပိတ်ထားပါသည်' });
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    const b = req.body || {};
    const title = String(b.title || '').trim();
    if (!title) return res.status(400).json({ ok: false, error: 'ဗီဒီယို ခေါင်းစဉ် ထည့်ပါ' });
    const videoUrl = b.videoBase64 ? saveBase64File(b.videoBase64, 'vid') : String(b.videoUrl || '').trim();
    const thumbUrl = b.thumbBase64 ? saveBase64File(b.thumbBase64, 'thb') : String(b.thumbUrl || '').trim();
    if (!videoUrl) return res.status(400).json({ ok: false, error: 'MP4 / WebM ဗီဒီယိုဖိုင် ရွေးချယ်ပါ' });

    const item = {
      id: 'VID-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      studioId: sid, channelName: sa.channelName || sa.name || sid,
      avatar: sa.avatar || '/assets/images/studio-logo.png',
      title: title.slice(0, 120),
      game: String(b.game || 'MLBB').slice(0, 40),
      kind: b.kind === 'video' ? 'video' : 'highlight',
      videoUrl, thumbUrl,
      views: 0, likes: [], comments: [],
      createdAt: new Date().toISOString(),
    };
    st.videos.unshift(item);
    saveSuiteState();
    res.json({ ok: true, video: item });
  });

  app.delete('/api/suite/studio/videos/:id', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    st.videos = st.videos.filter((v) => !(v.id === req.params.id && v.studioId === sid));
    saveSuiteState();
    res.json({ ok: true });
  });

  app.post('/api/suite/videos/:id/interact', (req, res) => {
    const st = loadSuiteState();
    const v = st.videos.find((x) => x.id === req.params.id);
    if (!v) return res.status(404).json({ ok: false, error: 'ဗီဒီယို မတွေ့ပါ' });
    const u = authShop(req), sa = authStudio(req);
    const actorId = sa ? String(sa.studioId || sa.id) : (u ? String(u.userId || u.id) : '');
    const actorName = sa ? (sa.channelName || sa.name || actorId) : (u?.name || actorId);
    const act = req.body?.action;
    if (act === 'view') {
      v.views = Number(v.views || 0) + 1;
    } else if (act === 'like') {
      if (!actorId) return res.status(401).json({ ok: false, error: 'Like ပေးရန် အကောင့်ဝင်ပါ' });
      v.likes = Array.isArray(v.likes) ? v.likes : [];
      const i = v.likes.indexOf(actorId);
      if (i > -1) v.likes.splice(i, 1); else v.likes.push(actorId);
    } else if (act === 'comment') {
      if (!actorId) return res.status(401).json({ ok: false, error: 'မှတ်ချက်ရေးရန် အကောင့်ဝင်ပါ' });
      const text = String(req.body?.text || '').trim().slice(0, 200);
      if (!text) return res.status(400).json({ ok: false, error: 'မှတ်ချက် ရေးပါ' });
      v.comments = Array.isArray(v.comments) ? v.comments : [];
      v.comments.unshift({ id: 'CM-' + Date.now(), actorId, actorName, text, createdAt: new Date().toISOString() });
      v.comments = v.comments.slice(0, 100);
    }
    saveSuiteState();
    res.json({ ok: true, views: v.views, likesCount: (v.likes || []).length, likedByMe: Boolean(actorId && (v.likes || []).includes(actorId)), comments: v.comments || [] });
  });

  // =========================================================================
  // 5. STREAMER BLOCK/UNBLOCK, REPORTS & BAN APPEALS
  // =========================================================================
  app.post('/api/suite/studio/block-viewer', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req);
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် ဝင်ပါ' });
    const sid = String(sa.studioId || sa.id || '');
    const userId = String(req.body?.userId || '').trim();
    if (!userId) return res.status(400).json({ ok: false, error: 'User ID ထည့်ပါ' });
    st.blockedViewers[sid] = Array.isArray(st.blockedViewers[sid]) ? st.blockedViewers[sid] : [];

    if (req.body?.unblock) {
      st.blockedViewers[sid] = st.blockedViewers[sid].filter((x) => String(x.userId) !== userId);
    } else if (!st.blockedViewers[sid].some((x) => String(x.userId) === userId)) {
      const u = findShopUserByIdOrEmail(userId);
      st.blockedViewers[sid].unshift({
        userId, userName: req.body?.userName || u?.name || userId,
        reason: String(req.body?.reason || 'Live ခန်းစည်းကမ်း ချိုးဖောက်မှု').slice(0, 120),
        blockedAt: new Date().toISOString(),
      });
    }
    saveSuiteState();
    if (io) io.emit('suite:viewer-block-changed', { studioId: sid, userId, blocked: !req.body?.unblock });
    res.json({ ok: true, blockedViewers: st.blockedViewers[sid] });
  });

  app.post('/api/suite/reports', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req), sa = authStudio(req);
    if (!u && !sa) return res.status(401).json({ ok: false, error: 'တိုင်ကြားရန် အကောင့် ဝင်ပါ' });
    const reporterId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);
    const reporterName = sa ? (sa.channelName || sa.name || reporterId) : (u.name || reporterId);
    const b = req.body || {};
    const targetId = String(b.targetId || '').trim();
    const reason = String(b.reason || '').trim();
    if (!targetId || !reason) return res.status(400).json({ ok: false, error: 'တိုင်ကြားလိုသော အကောင့်နှင့် အကြောင်းအရာ အပြည့်အစုံ ထည့်ပါ' });

    const rep = {
      id: 'RPT-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      reporterId, reporterName, reporterType: sa ? 'studio' : 'shop',
      targetId, targetName: String(b.targetName || targetId).slice(0, 80),
      targetType: targetId.startsWith('ST-') ? 'studio' : 'shop',
      category: String(b.category || 'စည်းကမ်းချိုးဖောက်မှု').slice(0, 60),
      reason: reason.slice(0, 320),
      status: 'OPEN', adminAction: '', banReason: '', banUntil: null,
      createdAt: new Date().toISOString(),
    };
    st.reports.unshift(rep);
    saveSuiteState();
    pushAlert(io, {
      type: 'report', severity: 'danger', actorId: targetId, actorName: rep.targetName,
      title: `တိုင်ကြားမှုအသစ်: ${rep.category}`,
      detail: `${reporterName} → ${rep.targetName}: ${rep.reason}`,
    });
    res.json({ ok: true, report: rep, message: 'တိုင်ကြားမှု ပေးပို့ပြီးပါပြီ။ စစ်ဆေးအရေးယူပေးပါမည်။' });
  });

  app.post('/api/suite/appeals', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req), sa = authStudio(req);
    const actorId = String(req.body?.actorId || (sa ? (sa.studioId || sa.id) : (u ? (u.userId || u.id) : ''))).trim();
    const message = String(req.body?.message || '').trim();
    if (!actorId || !message) return res.status(400).json({ ok: false, error: 'အကောင့် ID နှင့် အယူခံအကြောင်းပြချက် ရေးပါ' });
    const appRec = {
      id: 'APL-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      actorId, actorName: sa?.channelName || u?.name || actorId,
      actorType: actorId.startsWith('ST-') ? 'studio' : 'shop',
      message: message.slice(0, 400),
      status: 'PENDING', reply: '',
      createdAt: new Date().toISOString(),
    };
    st.appeals.unshift(appRec);
    saveSuiteState();
    pushAlert(io, {
      type: 'appeal', severity: 'info', actorId, actorName: appRec.actorName,
      title: `အယူခံလွှာအသစ် (${actorId})`,
      detail: appRec.message,
    });
    res.json({ ok: true, appeal: appRec, message: 'အယူခံလွှာ တင်သွင်းပြီးပါပြီ' });
  });

  // =========================================================================
  // 6. 3-STEP BLUE MARK VERIFICATION (REAL FACE SCAN + 1-MO FREE + 1-3 MO PAID)
  // =========================================================================
  app.get('/api/suite/bluemark/status', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req), u = authShop(req);
    if (!sa && !u) return res.status(401).json({ ok: false, error: 'အကောင့် ဝင်ပါ' });
    const actorId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);
    const active = isBlueMarkActive(actorId);
    const rec = st.blueMarks[actorId] || null;
    const pendingApp = st.blueMarkApps.find((a) => a.actorId === actorId && a.status === 'PENDING') || null;
    const actorEmailLow = String((sa || u)?.email || '').trim().toLowerCase();
    const linkedShopId = sa ? String(st.studioShopLinks[actorId]?.shopUserId || '') : '';
    const linkedStudId = u ? String(Object.keys(st.studioShopLinks || {}).find((k) => st.studioShopLinks[k]?.shopUserId === actorId) || '') : '';
    const alreadyEverApplied = st.blueMarkApps.some((a) => (
      a.actorId === actorId ||
      (linkedShopId && a.actorId === linkedShopId) ||
      (linkedStudId && a.actorId === linkedStudId) ||
      (actorEmailLow && String(a.gmail || '').trim().toLowerCase() === actorEmailLow)
    ) && a.status !== 'REJECTED');
    const trialUsed = Boolean(rec?.trialUsed || alreadyEverApplied);
    const canApply = !active && !pendingApp;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      actorId,
      actorType: sa ? 'studio' : 'shop',
      hasPassword: Boolean((sa || u) && ((sa || u).passwordHash || (sa || u).password || (sa || u).passHash)),
      active,
      canApply,
      blueMarkEnabled: st.settings.blueMarkEnabled !== false && (sa ? st.settings.blueMarkStudioEnabled !== false : st.settings.blueMarkShopEnabled !== false),
      paidEnabled: st.settings.blueMarkPaidEnabled !== false,
      autoApproveTrial: st.settings.blueMarkAutoApproveTrial !== false,
      trialEligible: Boolean(st.settings.blueMarkFreeTrialEnabled && !trialUsed),
      trialDays: st.settings.blueMarkTrialDays,
      monthlyPriceMmk: st.settings.blueMarkMonthlyPriceMmk,
      minAge: st.settings.blueMarkMinAge,
      record: rec,
      pendingApp: pendingApp ? { id: pendingApp.id, status: pendingApp.status, createdAt: pendingApp.createdAt, isFreeTrial: pendingApp.isFreeTrial, planMonths: pendingApp.planMonths } : null,
    });
  });

  app.post('/api/suite/bluemark/apply', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req), u = authShop(req);
    if (!sa && !u) return res.status(401).json({ ok: false, error: 'အကောင့် ဝင်ပါ' });
    const actorType = sa ? 'studio' : 'shop';
    const actorId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);

    // STRICT 1-PER-ACCOUNT across BOTH TIVO SHOP & TIVO STUDIO!
    const actorEmailLow = String((sa || u)?.email || '').trim().toLowerCase();
    const linkedShopId = sa ? String(st.studioShopLinks[actorId]?.shopUserId || '') : '';
    if (isBlueMarkActive(actorId) || (linkedShopId && isBlueMarkActive(linkedShopId))) {
      return res.status(400).json({ ok: false, error: 'သင့်အကောင့်တွင် တရားဝင် Blue Mark ရရှိပြီးဖြစ်ပါသည်။ အကောင့်တစ်ခုလျှင် တစ်ကြိမ်သာ လျှောက်ထားနိုင်ပါသည်။' });
    }
    if (st.blueMarkApps.some((a) => a.actorId === actorId && a.status === 'PENDING')) {
      return res.status(400).json({ ok: false, error: 'လျှောက်လွှာတစ်ခု စစ်ဆေးနေဆဲဖြစ်ပါသည်။' });
    }

    const b = req.body || {};
    const fullName = String(b.fullName || '').trim();
    const age = Number(b.age || 0);
    const phone = String(b.phone || '').trim();
    const gmail = String(b.gmail || '').trim();
    const accountPassword = String(b.accountPassword || b.securityPin || '').trim();
    const faceLivenessScore = Number(b.faceLivenessScore || 0);
    const faceSharpnessScore = Number(b.faceSharpnessScore || 0);
    const facePhotoUrl = saveBase64File(b.facePhotoBase64, 'face');
    const actorObj = sa || u;

    if (!fullName || fullName.length < 2) return res.status(400).json({ ok: false, error: 'အမည်အပြည့်အစုံ ထည့်ပါ' });
    if (age < Number(st.settings.blueMarkMinAge || 16) || age > 100) return res.status(400).json({ ok: false, error: `အသက် ${st.settings.blueMarkMinAge || 16} နှစ်နှင့်အထက် ဖြစ်ရပါမည်` });
    if (!phone || phone.length < 7) return res.status(400).json({ ok: false, error: 'ဖုန်းနံပါတ် အမှန်ထည့်ပါ' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) return res.status(400).json({ ok: false, error: 'Gmail လိပ်စာ အမှန်ထည့်ပါ' });

    const actorHasPw = Boolean(actorObj && (actorObj.passwordHash || actorObj.password || actorObj.passHash));
    if (!actorHasPw) {
      return res.status(400).json({ ok: false, needSetPassword: true, error: 'Google ဖြင့် ဝင်ထားသော အကောင့်ဖြစ်၍ စကားဝှက် အရင်သတ်မှတ်ပါ' });
    }
    if (!accountPassword) {
      return res.status(400).json({ ok: false, error: 'လက်ရှိ အကောင့်စကားဝှက် (Password) ထည့်သွင်းပါ' });
    }
    if (!verifyActorPassword(actorObj, accountPassword)) {
      return res.status(403).json({ ok: false, error: 'လက်ရှိ အကောင့်စကားဝှက်နှင့် မကိုက်ညီပါ — အမှန်ထည့်သွင်းပါ' });
    }
    if (!facePhotoUrl || faceLivenessScore < 60) {
      return res.status(400).json({ ok: false, error: 'တကယ့်ကင်မရာဖြင့် မျက်နှာစကန်ဖတ်ခြင်း (Live Face Scan) အောင်မြင်အောင် အရင်လုပ်ဆောင်ပါ' });
    }

    const trialUsed = Boolean(st.blueMarks[actorId]?.trialUsed || st.blueMarkApps.some((a) => (a.actorId === actorId || (linkedShopId && a.actorId === linkedShopId) || (actorEmailLow && String(a.gmail || '').toLowerCase() === actorEmailLow)) && a.isFreeTrial && a.status !== 'REJECTED'));
    const isFreeTrial = Boolean(b.isFreeTrial);
    let planMonths = Math.max(1, Math.min(3, Number(b.planMonths || 1)));
    let amountMmk = 0, paymentMethod = 'free_trial', bankName = '', txId = '', slipUrl = '';

    if (isFreeTrial) {
      if (!st.settings.blueMarkFreeTrialEnabled || trialUsed) {
        return res.status(400).json({ ok: false, error: '၁ လ အခမဲ့အစမ်းသုံးခွင့်ကို တစ်ကြိမ်သာ အသုံးပြုနိုင်ပါသည်။ ၁ လ မှ ၃ လ ငွေပေးချေမှုဖြင့် ဆက်လက်လျှောက်ထားပါ။' });
      }
      planMonths = 1;
    } else {
      amountMmk = planMonths * Number(st.settings.blueMarkMonthlyPriceMmk || 15000);
      paymentMethod = b.paymentMethod === 'wallet' ? 'wallet' : 'bank';
      if (paymentMethod === 'wallet') {
        const shopU = u || getLinkedShopForStudio(sa);
        if (!shopU) return res.status(400).json({ ok: false, error: 'Wallet ဖြင့်ပေးချေရန် TIVO SHOP အကောင့် ချိတ်ဆက်ပါ' });
        const curBal = getUserBalance(shopU);
        if (curBal < amountMmk) return res.status(400).json({ ok: false, error: `Wallet လက်ကျန် မလုံလောက်ပါ (${curBal.toLocaleString()} MMK)` });
        setUserBalance(shopU, curBal - amountMmk);
      } else {
        bankName = String(b.bankName || '').trim();
        txId = String(b.txId || '').trim();
        slipUrl = saveBase64File(b.slipBase64, 'bmslip');
        if (!bankName || !txId) return res.status(400).json({ ok: false, error: 'ဘဏ်အမည်နှင့် ငွေလွှဲနံပါတ် (TX ID) ထည့်ပါ' });
      }
    }

    const appRec = {
      id: 'BM-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      actorId, actorType, fullName, age, phone, gmail,
      passwordVerified: true,
      facePhotoUrl, faceLivenessScore, faceSharpnessScore,
      planMonths, isFreeTrial, amountMmk, paymentMethod, bankName, txId, slipUrl,
      status: 'PENDING', note: '',
      createdAt: new Date().toISOString(),
    };
    if (st.settings.blueMarkEnabled === false || (actorType === 'studio' ? st.settings.blueMarkStudioEnabled === false : st.settings.blueMarkShopEnabled === false)) {
      return res.status(403).json({ ok: false, error: 'Blue Mark လျှောက်ထားမှုစနစ် ယာယီပိတ်ထားပါသည်' });
    }
    if (!isFreeTrial && st.settings.blueMarkPaidEnabled === false) {
      return res.status(403).json({ ok: false, error: 'ငွေပေးချေသက်တမ်းတိုးစနစ် ယာယီပိတ်ထားပါသည်' });
    }

    const autoActivate = Boolean(isFreeTrial && st.settings.blueMarkAutoApproveTrial !== false);
    if (autoActivate) {
      const days = Number(st.settings.blueMarkTrialDays || 30);
      appRec.status = 'APPROVED';
      st.blueMarks[actorId] = {
        actorId, actorType, active: true, plan: 'trial_1m', trialUsed: true,
        grantedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + days * 86400000).toISOString(),
      };
    }

    st.blueMarkApps.unshift(appRec);
    saveSuiteState();

    pushAlert(io, {
      type: 'bluemark', severity: 'info', actorId, actorName: fullName,
      title: `Blue Mark ${autoActivate ? 'အတည်ပြုပြီး (1-Mo Free)' : 'လျှောက်လွှာအသစ်'}`,
      detail: `${fullName} (${actorId}) • Face Scan: ${faceLivenessScore}%`,
    });

    res.json({
      ok: true,
      activated: autoActivate,
      blueMark: st.blueMarks[actorId] || null,
      application: appRec,
      message: autoActivate
        ? 'မျက်နှာစကန် အောင်မြင်ပြီး ၁ လ အခမဲ့ Blue Mark ကို သင့်ပရိုဖိုင်တွင် ချက်ချင်းဖွင့်ပေးပြီးပါပြီ။'
        : 'Blue Mark လျှောက်ထားမှု အောင်မြင်ပါသည်။ ၃ ရက်အတွင်း စစ်ဆေးအကြောင်းပြန်ပေးမည်ဖြစ်ပြီး သင့်အကောင့်လုံခြုံရေးကို ပိုမိုမြှင့်တင်ပေးပါမည်။',
    });
  });

  // =========================================================================
  // 7. REAL DEVICE TRACKING & 2-DEVICE SECURITY PROTECTION
  // =========================================================================
  app.post('/api/suite/device/heartbeat', async (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req), u = authShop(req);
    if (!sa && !u) return res.json({ ok: true, guest: true });
    const actorType = sa ? 'studio' : 'shop';
    const actorId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);
    const actorName = sa ? (sa.channelName || sa.name || actorId) : (u.name || actorId);
    const deviceId = String(req.body?.deviceId || '').trim().slice(0, 64);
    if (!deviceId) return res.json({ ok: true });

    const parsed = parseUserAgentDevice(req.headers['user-agent'] || '', req.headers || {});
    const customModel = normalizeDeviceBrand(String(req.body?.modelHint || '').trim().slice(0, 60));
    const model = customModel || parsed.model;
    const ip = getClientIp(req).replace(/^::ffff:/, '');
    const country = await resolveCountryCode(req);
    const now = new Date().toISOString();

    st.devices[actorId] = Array.isArray(st.devices[actorId]) ? st.devices[actorId] : [];
    let dev = st.devices[actorId].find((d) => d.deviceId === deviceId);
    const isNewDevice = !dev;
    const actorObj = sa || u;
    const actorEmail = String(actorObj?.email || '').trim();
    const loginProvider = (actorObj?.googleId || /google/i.test(String(actorObj?.provider || actorObj?.loginProvider || '')) || /@gmail\.com$/i.test(actorEmail)) ? 'Google / Gmail' : 'Email';
    if (!dev) {
      dev = {
        deviceId, actorId, actorType, actorName, email: actorEmail, loginProvider,
        model, os: parsed.os, browser: parsed.browser,
        screen: String(req.body?.screenHint || '').slice(0, 24),
        ip, country, firstSeen: now, lastSeen: now,
        blocked: false, verified: st.devices[actorId].length === 0,
      };
      st.devices[actorId].unshift(dev);
    } else {
      if (actorEmail) dev.email = actorEmail;
      dev.loginProvider = loginProvider;
    
      dev.model = normalizeDeviceBrand(customModel || model || dev.model) || dev.model; dev.os = parsed.os; dev.browser = parsed.browser; if (req.body?.screenHint) dev.screen = String(req.body.screenHint).slice(0, 24); dev.ip = ip; dev.country = country; dev.lastSeen = now;
    }

    // If user explicitly logged back in on a previously blocked/unverified 2nd phone, re-trigger security alert & verification!
    const isFreshLogin = Boolean(req.body?.freshLogin);
    let reTriggeredAlert = false;
    if (!isNewDevice && dev.blocked && isFreshLogin) {
      dev.blocked = false;
      dev.verified = false;
      dev.firstSeen = now;
      reTriggeredAlert = true;
    }

    const activeDevices = st.devices[actorId].filter((d) => !d.blocked);
    const multiDeviceDetected = activeDevices.length >= 2;

    if ((isNewDevice || reTriggeredAlert) && multiDeviceDetected) {
      pushAlert(io, {
        type: 'security_2dev', severity: 'danger', actorId, actorName,
        title: `လုံခြုံရေးသတိပေးချက်: ဖုန်း ${activeDevices.length} လုံး ဝင်ရောက်နေသည် (${actorId})`,
        detail: `${actorName} (${actorEmail || actorId}) — စက်အသစ်: ${model} (${parsed.os} • ${country})`,
      });
      if (io) {
        io.emit('suite:login-approval-request', {
          actorId, actorType, actorName, email: actorEmail, loginProvider,
          newDevice: { deviceId: dev.deviceId, model: dev.model, os: dev.os, browser: dev.browser, country: dev.country, screen: dev.screen, firstSeen: dev.firstSeen },
        });
      }
    }
    saveSuiteState();

    const hasTrustedOther = activeDevices.some((d) => d.deviceId !== deviceId && d.verified);
    const requiresVerification = Boolean(st.settings.strictTwoDeviceSecurity && !dev.verified && hasTrustedOther);
    const primaryDev = activeDevices.find((d) => d.verified) || activeDevices[0] || null;

    const pendingForPrimary = dev.verified
      ? activeDevices.filter((d) => d.deviceId !== deviceId && !d.verified).map((d) => ({
          deviceId: d.deviceId, model: normalizeDeviceBrand(d.model) || d.model, os: d.os, browser: d.browser, country: d.country, screen: d.screen || '', firstSeen: d.firstSeen, email: d.email || actorEmail, loginProvider: d.loginProvider || loginProvider,
        }))
      : [];

    res.json({
      ok: true,
      actorId,
      email: actorEmail,
      loginProvider,
      deviceBlocked: Boolean(dev.blocked),
      requiresVerification,
      hasLocalPassword: Boolean(actorObj && (actorObj.passwordHash || actorObj.password || actorObj.passHash)),
      pendingApprovalRequests: pendingForPrimary,
      primaryDevice: primaryDev ? { model: primaryDev.model, os: primaryDev.os, country: primaryDev.country } : null,
      strictTwoDeviceSecurity: Boolean(st.settings.strictTwoDeviceSecurity),
      multiDeviceDetected,
      activeDevices: activeDevices.map((d) => ({
        deviceId: d.deviceId, model: normalizeDeviceBrand(d.model) || d.model, os: d.os, browser: d.browser, country: d.country,
        email: d.email || '', loginProvider: d.loginProvider || '',
        firstSeen: d.firstSeen, lastSeen: d.lastSeen, screen: d.screen || '', ip: d.ip || '', verified: Boolean(d.verified), isCurrent: d.deviceId === deviceId,
      })),
    });
  });

  // Primary Phone "Is This You?" Decision (Approve OR Block 2nd Device in Real Time!)
  app.post('/api/suite/device/primary-decision', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req), u = authShop(req);
    if (!sa && !u) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ရောက်ရန် လိုအပ်ပါသည်' });
    const actorId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);
    const targetDeviceId = String(req.body?.targetDeviceId || '').trim();
    const approve = Boolean(req.body?.approve);
    const list = st.devices[actorId] || [];
    const target = list.find((d) => d.deviceId === targetDeviceId);
    if (!target) return res.status(404).json({ ok: false, error: 'စက်အချက်အလက် မတွေ့ပါ' });

    if (approve) {
      target.verified = true;
      target.blocked = false;
      saveSuiteState();
      if (io) io.emit('suite:device-approved', { actorId, targetDeviceId });
      return res.json({ ok: true, approved: true, message: `${target.model} ကို ဝင်ရောက်ခွင့် ပြုလိုက်ပါပြီ` });
    } else {
      target.blocked = true;
      target.verified = false;
      saveSuiteState();
      if (io) io.emit('suite:force-device-logout', { actorId, targetDeviceId });
      return res.json({ ok: true, approved: false, message: `${target.model} ကို ချက်ချင်းထွက်ခိုင်းပြီး ပိတ်ပင်လိုက်ပါပြီ` });
    }
  });

  // Real 2nd-Phone Verification Challenge (Verifies Gmail / Phone / Account ID before granting access)
  app.post('/api/suite/device/verify', (req, res) => {
    const st = loadSuiteState();
    const sa = authStudio(req), u = authShop(req);
    if (!sa && !u) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ရောက်ရန် လိုအပ်ပါသည်' });
    const actor = sa || u;
    const actorId = sa ? String(sa.studioId || sa.id) : String(u.userId || u.id);
    const deviceId = String(req.body?.deviceId || '').trim();
    const gmailInput = String(req.body?.gmail || req.body?.confirmInput || '').trim().toLowerCase();
    const passwordInput = String(req.body?.password || '').trim();
    const kickOthers = Boolean(req.body?.kickOthers);

    const list = st.devices[actorId] || [];
    const dev = list.find((d) => d.deviceId === deviceId);
    if (!dev) return res.status(404).json({ ok: false, error: 'စက်အချက်အလက် မတွေ့ပါ' });

    if (!gmailInput) {
      return res.status(400).json({ ok: false, error: 'အကောင့် Gmail လိပ်စာ ထည့်သွင်းပါ' });
    }
    const actorEmail = String(actor.email || '').trim().toLowerCase();
    const emailOk = actorEmail ? (gmailInput === actorEmail) : (gmailInput === actorId.toLowerCase());
    if (!emailOk) {
      return res.status(403).json({ ok: false, error: 'Gmail လိပ်စာ မမှန်ကန်ပါ' });
    }

    const hasPw = Boolean(actor.passwordHash || actor.password || actor.passHash);
    if (hasPw) {
      if (!passwordInput) {
        return res.status(400).json({ ok: false, error: 'အကောင့် Password ထည့်သွင်းပါ' });
      }
      if (!verifyActorPassword(actor, passwordInput)) {
        return res.status(403).json({ ok: false, error: 'Password မမှန်ကန်ပါ' });
      }
    } else {
      // Google-only account without local password: require matching Account ID or Primary-Phone approval
      const idCheck = passwordInput.toLowerCase();
      if (!idCheck || idCheck !== actorId.toLowerCase()) {
        return res.status(403).json({ ok: false, error: 'Google အကောင့်ဖြစ်၍ မူလဖုန်းမှ ခွင့်ပြုချက် သို့မဟုတ် အကောင့် ID မှန်ကန်စွာ ထည့်ပါ' });
      }
    }

    dev.verified = true;
    dev.blocked = false;
    if (kickOthers) {
      list.forEach((d) => { if (d.deviceId !== deviceId) d.blocked = true; });
      if (io) io.emit('suite:force-device-logout', { actorId, keepDeviceId: deviceId });
    }
    saveSuiteState();
    pushAlert(io, {
      type: 'security_verified', severity: 'info', actorId, actorName: actor.channelName || actor.name || actorId,
      title: `ဖုန်းအသစ် အတည်ပြုပြီး (${actorId})`,
      detail: `${dev.model} (${dev.os}) ကို Gmail နှင့် Password ဖြင့် အတည်ပြုပြီးပါပြီ`,
    });
    res.json({ ok: true, message: 'ဖုန်းအသစ် အတည်ပြုပြီးပါပြီ' });
  });

  // =========================================================================
  // 8. ADMIN MASTER ENDPOINTS (FINANCE, BLUE MARK, REPORTS, DEVICES, GEO, CONTROLS)
  // =========================================================================
  app.get('/api/suite/admin/state', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const allDevices = Object.values(st.devices).flat().map((d) => ({ ...d, model: normalizeDeviceBrand(d.model) || d.model })).sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen));
    const multiDeviceAccounts = Object.entries(st.devices)
      .map(([actorId, list]) => ({ actorId, active: list.filter((d) => !d.blocked) }))
      .filter((x) => x.active.length >= 2);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      state: st,
      analytics: (() => {
        const usersList = getShopUsers();
        const studiosList = getStudioAccounts();
        const totalWalletMmk = usersList.reduce((acc, u) => acc + getUserBalance(u), 0);
        const totalGiftMmk = (st.giftOrders || []).filter((o) => o.status === 'APPROVED').reduce((acc, o) => acc + Number(o.amountMmk || 0), 0);
        const totalWdMmk = (st.withdrawals || []).filter((w) => w.status === 'PAID').reduce((acc, w) => acc + Number(w.netMmk || 0), 0);
        const verifiedCount = Object.values(st.blueMarks || {}).filter((b) => b && b.active).length;
        const days = [];
        for (let d = 6; d >= 0; d--) {
          const dt = new Date(Date.now() - d * 86400000);
          const key = dt.toISOString().slice(0, 10);
          const lbl = `${dt.getDate()}/${dt.getMonth() + 1}`;
          const gDay = (st.giftOrders || []).filter((o) => String(o.createdAt || '').startsWith(key)).reduce((a, o) => a + Number(o.amountMmk || 0), 0);
          const cDay = (st.giftOrders || []).filter((o) => String(o.createdAt || '').startsWith(key)).length
            + (st.withdrawals || []).filter((w) => String(w.createdAt || '').startsWith(key)).length
            + (st.blueMarkApps || []).filter((b) => String(b.createdAt || '').startsWith(key)).length;
          days.push({ label: lbl, revenue: gDay, activity: cDay });
        }
        return {
          totalUsers: usersList.length,
          totalCreators: studiosList.length,
          verifiedCount,
          totalWalletMmk,
          totalGiftMmk,
          totalWdMmk,
          shopSharePct: usersList.length + studiosList.length ? Math.round((usersList.length / (usersList.length + studiosList.length)) * 100) : 72,
          days,
        };
      })(),
      summary: {
        pendingGiftSlips: st.giftOrders.filter((x) => x.status === 'PENDING').length,
        pendingExchanges: st.exchanges.filter((x) => x.status === 'PENDING').length,
        pendingWithdrawals: st.withdrawals.filter((x) => x.status === 'PENDING').length,
        pendingBlueMarks: st.blueMarkApps.filter((x) => x.status === 'PENDING').length,
        openReports: st.reports.filter((x) => x.status === 'OPEN').length,
        pendingAppeals: st.appeals.filter((x) => x.status === 'PENDING').length,
        multiDeviceCount: multiDeviceAccounts.length,
        unreadAlerts: st.securityAlerts.filter((a) => !a.read).length,
        shopUsersCount: getShopUsers().length,
        studioCreatorsCount: getStudioAccounts().length,
        linkedStudiosCount: Object.keys(st.studioLinks || {}).length,
        verifiedShopCount: Object.values(st.blueMarks || {}).filter((b) => b.active && b.actorType === 'shop').length,
        verifiedStudioCount: Object.values(st.blueMarks || {}).filter((b) => b.active && b.actorType === 'studio').length,
        totalVideosCount: (st.videos || []).length,
      },
      devicesFlat: allDevices.slice(0, 120),
      multiDeviceAccounts,
    });
  });

  app.post('/api/suite/admin/settings', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const b = req.body || {};
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (k in b) {
        if (k === 'blockedCountries' || k === 'blockedCountriesShop' || k === 'blockedCountriesStudio') {
          st.settings[k] = (Array.isArray(b[k]) ? b[k] : String(b[k] || '').split(/[,\s]+/))
            .map((x) => String(x || '').trim().toUpperCase()).filter((x) => /^[A-Z]{2}$/.test(x));
        } else if (typeof DEFAULT_SETTINGS[k] === 'boolean') {
          st.settings[k] = Boolean(b[k]);
        } else if (typeof DEFAULT_SETTINGS[k] === 'string') {
          st.settings[k] = String(b[k] || DEFAULT_SETTINGS[k]).trim().slice(0, 32);
        } else {
          st.settings[k] = Number(b[k] || DEFAULT_SETTINGS[k]);
        }
      }
    }
    saveSuiteState();
    if (io) io.emit('suite:settings-updated', st.settings);
    res.json({ ok: true, settings: st.settings });
  });

  app.post('/api/suite/admin/gifts/catalog', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    if (Array.isArray(req.body?.giftCatalog)) st.giftCatalog = req.body.giftCatalog;
    saveSuiteState();
    res.json({ ok: true, giftCatalog: st.giftCatalog });
  });

  app.post('/api/suite/admin/finance/gift-order/:id', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const ord = st.giftOrders.find((x) => x.id === req.params.id);
    if (!ord || ord.status !== 'PENDING') return res.status(404).json({ ok: false, error: 'Order မတွေ့ပါ' });
    ord.status = req.body?.approve ? 'APPROVED' : 'REJECTED';
    saveSuiteState();
    if (ord.status === 'APPROVED') creditGiftToCreator(ord);
    res.json({ ok: true, order: ord });
  });

  app.post('/api/suite/admin/finance/exchange/:id', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const ex = st.exchanges.find((x) => x.id === req.params.id);
    if (!ex || ex.status !== 'PENDING') return res.status(404).json({ ok: false, error: 'Exchange မတွေ့ပါ' });
    if (req.body?.approve) {
      ex.status = 'APPROVED';
      const u = findShopUserByIdOrEmail(ex.shopUserId);
      if (u) setUserBalance(u, getUserBalance(u) + Number(ex.netMmk || 0));
    } else {
      ex.status = 'REJECTED';
      if (!st.creatorWallets[ex.studioId]) st.creatorWallets[ex.studioId] = { availableMmk: 0, totalGiftMmk: 0, totalWithdrawnMmk: 0 };
      st.creatorWallets[ex.studioId].availableMmk += Number(ex.grossMmk || 0);
    }
    saveSuiteState();
    res.json({ ok: true, exchange: ex });
  });

  app.post('/api/suite/admin/finance/withdraw/:id', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const wd = st.withdrawals.find((x) => x.id === req.params.id);
    if (!wd || wd.status !== 'PENDING') return res.status(404).json({ ok: false, error: 'Withdrawal မတွေ့ပါ' });
    if (req.body?.approve) {
      wd.status = 'PAID';
    } else {
      wd.status = 'REJECTED';
      const u = findShopUserByIdOrEmail(wd.shopUserId);
      if (u) setUserBalance(u, getUserBalance(u) + Number(wd.grossMmk || 0));
    }
    saveSuiteState();
    pushUserNotification({
      targetPlatform: 'all', targetActorId: wd.shopUserId || wd.actorId, type: 'finance',
      severity: wd.status === 'PAID' ? 'success' : 'danger',
      title: wd.status === 'PAID' ? 'ဘဏ်ငွေထုတ်မှု အောင်မြင်ပါသည်' : 'ဘဏ်ငွေထုတ်လွှာ ပယ်ချခံရပါသည်',
      message: wd.status === 'PAID' ? `${wd.bankName} (${wd.accountNumber}) သို့ ${Number(wd.netMmk).toLocaleString()} MMK လွှဲပြီးပါပြီ။` : `${Number(wd.grossMmk).toLocaleString()} MMK ကို Wallet ထဲ ပြန်ထည့်ပေးထားပါသည်။`,
    });
    res.json({ ok: true, withdrawal: wd });
  });

  app.post('/api/suite/admin/bluemark/decision/:id', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const appRec = st.blueMarkApps.find((a) => a.id === req.params.id);
    if (!appRec) return res.status(404).json({ ok: false, error: 'လျှောက်လွှာ မတွေ့ပါ' });
    const approve = Boolean(req.body?.approve);
    const months = Math.max(1, Math.min(3, Number(req.body?.months || appRec.planMonths || 1)));
    appRec.status = approve ? 'APPROVED' : 'REJECTED';
    appRec.note = String(req.body?.note || '').slice(0, 160);
    if (approve) {
      const days = appRec.isFreeTrial ? Number(st.settings.blueMarkTrialDays || 30) : months * 30;
      st.blueMarks[appRec.actorId] = {
        actorId: appRec.actorId, actorType: appRec.actorType,
        active: true,
        plan: appRec.isFreeTrial ? 'trial_1m' : `paid_${months}m`,
        trialUsed: Boolean(appRec.isFreeTrial || st.blueMarks[appRec.actorId]?.trialUsed),
        grantedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + days * 86400000).toISOString(),
      };
    }
    saveSuiteState();
    pushUserNotification({
      targetPlatform: appRec.actorType, targetActorId: appRec.actorId, type: 'bluemark',
      severity: approve ? 'success' : 'danger',
      title: approve ? 'တရားဝင် Blue Mark အတည်ပြုပြီးပါပြီ' : 'Blue Mark လျှောက်လွှာ ပယ်ချခံရပါသည်',
      message: approve ? `သင့်အကောင့်တွင် Blue Mark (${months} လ) ဖွင့်ပေးပြီးပါပြီ။` : (appRec.note || 'အချက်အလက် ပြန်လည်စစ်ဆေးပြီး ထပ်မံလျှောက်ထားနိုင်ပါသည်။'),
    });
    res.json({ ok: true, application: appRec });
  });

  app.get('/api/suite/admin/accounts/search', requireAdmin, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const st = loadSuiteState();
    const shopHits = getShopUsers().filter((u) => !q || String(u.userId || u.id || '').toLowerCase().includes(q) || String(u.name || '').toLowerCase().includes(q) || String(u.email || '').toLowerCase().includes(q)).slice(0, 20).map((u) => {
      const id = String(u.userId || u.id || '');
      return { id, type: 'shop', name: u.name || id, email: u.email || '', balance: getUserBalance(u), verified: isBlueMarkActive(id), blueMark: st.blueMarks[id] || null, devices: (st.devices[id] || []).filter((d) => !d.blocked) };
    });
    const studioHits = getStudioAccounts().filter((a) => !q || String(a.studioId || a.id || '').toLowerCase().includes(q) || String(a.channelName || a.name || '').toLowerCase().includes(q) || String(a.email || '').toLowerCase().includes(q)).slice(0, 20).map((a) => {
      const id = String(a.studioId || a.id || '');
      return { id, type: 'studio', name: a.channelName || a.name || id, email: a.email || '', linkedShop: st.studioLinks[id]?.shopUserId || '', verified: isBlueMarkActive(id), blueMark: st.blueMarks[id] || null, devices: (st.devices[id] || []).filter((d) => !d.blocked) };
    });
    res.json({ ok: true, results: [...shopHits, ...studioHits] });
  });

  app.post('/api/suite/admin/bluemark/direct', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const targetId = String(req.body?.targetId || '').trim();
    if (!targetId) return res.status(400).json({ ok: false, error: 'TV-ID သို့မဟုတ် ST-ID ထည့်ပါ' });
    const grant = Boolean(req.body?.grant);
    const months = Math.max(1, Math.min(3, Number(req.body?.months || 1)));
    const actorType = targetId.startsWith('ST-') ? 'studio' : 'shop';
    if (grant) {
      st.blueMarks[targetId] = {
        actorId: targetId, actorType, active: true, plan: `direct_${months}m`,
        trialUsed: Boolean(st.blueMarks[targetId]?.trialUsed),
        grantedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + months * 30 * 86400000).toISOString(),
      };
    } else if (st.blueMarks[targetId]) {
      st.blueMarks[targetId].active = false;
    }
    saveSuiteState();
    res.json({ ok: true, blueMark: st.blueMarks[targetId] || null });
  });

  app.post('/api/suite/admin/reports/:id/action', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const rep = st.reports.find((r) => r.id === req.params.id);
    if (!rep) return res.status(404).json({ ok: false, error: 'Report မတွေ့ပါ' });
    const action = String(req.body?.action || 'dismiss');
    const reason = String(req.body?.reason || rep.reason || 'စည်းကမ်းချိုးဖောက်မှု').slice(0, 220);
    if (action === 'temp_ban' || action === 'perm_ban') {
      const hours = Math.max(1, Number(req.body?.hours || 24));
      const until = action === 'perm_ban' ? null : new Date(Date.now() + hours * 3600000).toISOString();
      st.bans[rep.targetId] = { actorId: rep.targetId, actorType: rep.targetType, permanent: action === 'perm_ban', until, reason, reportId: rep.id, bannedAt: new Date().toISOString() };
      rep.status = 'ACTIONED';
      rep.adminAction = action === 'perm_ban' ? 'Permanent Ban' : `Temp Ban (${hours}h)`;
      rep.banReason = reason;
      rep.banUntil = until;
      if (io) io.emit('suite:account-banned', st.bans[rep.targetId]);
    } else {
      rep.status = 'DISMISSED';
      rep.adminAction = 'Dismissed';
    }
    saveSuiteState();
    res.json({ ok: true, report: rep });
  });

  app.post('/api/suite/admin/appeals/:id/decision', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const apl = st.appeals.find((a) => a.id === req.params.id);
    if (!apl) return res.status(404).json({ ok: false, error: 'Appeal မတွေ့ပါ' });
    const approve = Boolean(req.body?.approve);
    apl.status = approve ? 'APPROVED' : 'REJECTED';
    apl.reply = String(req.body?.reply || '').slice(0, 200);
    if (approve) delete st.bans[apl.actorId];
    saveSuiteState();
    res.json({ ok: true, appeal: apl });
  });

  app.post('/api/suite/admin/devices/block', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const actorId = String(req.body?.actorId || '').trim();
    const deviceId = String(req.body?.deviceId || '').trim();
    const list = st.devices[actorId] || [];
    const d = list.find((x) => x.deviceId === deviceId);
    if (!d) return res.status(404).json({ ok: false, error: 'Device မတွေ့ပါ' });
    d.blocked = Boolean(req.body?.blocked);
    saveSuiteState();
    if (d.blocked && io) io.emit('suite:force-device-logout', { actorId, targetDeviceId: deviceId });
    res.json({ ok: true, device: d });
  });

  app.post('/api/suite/admin/alerts/read-all', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    st.securityAlerts.forEach((a) => { a.read = true; });
    saveSuiteState();
    res.json({ ok: true });
  });

  // =========================================================================
  // 9. ADMIN-ONLY MANUAL UPDATE RELEASE (ZERO AUTO-UPDATE / ZERO AUTO-RELOAD)
  // =========================================================================
  app.get('/api/suite/release-info', (req, res) => {
    const st = loadSuiteState();
    st.manualReleases = st.manualReleases || {
      shop: { enabled: false, releaseId: '', latestVersion: '45.18.0', notes: '', apkUrl: '/api/v48/download-shop-apk', updatedAt: '' },
      studio: { enabled: false, releaseId: '', latestVersion: '45.18.0', notes: '', apkUrl: '/api/v48/download-studio-apk', updatedAt: '' },
    };
    const pl = String(req.query.platform || 'shop').toLowerCase();
    res.setHeader('Cache-Control', 'no-store');
    if (pl === 'all') return res.json({ ok: true, releases: st.manualReleases });
    res.json({ ok: true, release: pl === 'studio' ? st.manualReleases.studio : st.manualReleases.shop });
  });

  app.post('/api/suite/admin/release-info', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const b = req.body || {};
    const rid = 'REL-' + Date.now();
    const shVer = String(b.shop?.latestVersion || '45.18.0').trim().slice(0, 24);
    const stVer = String(b.studio?.latestVersion || '45.18.0').trim().slice(0, 24);
    st.manualReleases = {
      shop: {
        enabled: Boolean(b.shop?.enabled),
        releaseId: b.shop?.enabled ? rid : '',
        latestVersion: shVer,
        notes: String(b.shop?.notes || '').trim().slice(0, 260),
        apkUrl: String(b.shop?.apkUrl || '/api/v48/download-shop-apk').trim(),
        updatedAt: new Date().toISOString(),
      },
      studio: {
        enabled: Boolean(b.studio?.enabled),
        releaseId: b.studio?.enabled ? rid : '',
        latestVersion: stVer,
        notes: String(b.studio?.notes || '').trim().slice(0, 260),
        apkUrl: String(b.studio?.apkUrl || '/api/v48/download-studio-apk').trim(),
        updatedAt: new Date().toISOString(),
      },
    };
    saveSuiteState();
    if (st.manualReleases.shop.enabled) {
      pushUserNotification({ targetPlatform: 'shop', type: 'update', severity: 'info', title: `TIVO SHOP ဗာရှင်းအသစ် (v${shVer})`, message: st.manualReleases.shop.notes || 'ဗာရှင်းအသစ် ထွက်ရှိနေပါပြီ။ ပရိုဖိုင်မှတစ်ဆင့် အပ်ဒိတ်သွင်းနိုင်ပါသည်။' });
    }
    if (st.manualReleases.studio.enabled) {
      pushUserNotification({ targetPlatform: 'studio', type: 'update', severity: 'info', title: `TIVO STUDIO ဗာရှင်းအသစ် (v${stVer})`, message: st.manualReleases.studio.notes || 'Studio ဗာရှင်းအသစ် ထွက်ရှိနေပါပြီ။ ပရိုဖိုင်မှတစ်ဆင့် အပ်ဒိတ်သွင်းနိုင်ပါသည်။' });
    }
    if (io) io.emit('suite:manual-release', st.manualReleases);
    res.json({ ok: true, releases: st.manualReleases });
  });

  // =========================================================================
  // 10. UNIFIED REAL-TIME NOTIFICATION CENTER (SHOP + STUDIO + ADMIN BROADCAST)
  // =========================================================================
  app.get('/api/suite/notifications', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req), sa = authStudio(req);
    const pl = String(req.query.platform || (sa ? 'studio' : 'shop')).toLowerCase();
    const actorId = sa ? String(sa.studioId || sa.id || '') : (u ? String(u.userId || u.id || '') : 'guest');
    const list = (st.userNotifications || [])
      .filter((n) => (n.targetPlatform === 'all' || n.targetPlatform === pl) && (!n.targetActorId || n.targetActorId === actorId))
      .slice(0, 40)
      .map((n) => ({
        id: n.id, type: n.type, severity: n.severity, title: n.title, message: n.message,
        createdAt: n.createdAt, read: Array.isArray(n.readBy) && n.readBy.includes(actorId),
      }));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, notifications: list, unreadCount: list.filter((x) => !x.read).length });
  });

  app.post('/api/suite/notifications/read-all', (req, res) => {
    const st = loadSuiteState();
    const u = authShop(req), sa = authStudio(req);
    const actorId = sa ? String(sa.studioId || sa.id || '') : (u ? String(u.userId || u.id || '') : 'guest');
    (st.userNotifications || []).forEach((n) => {
      n.readBy = Array.isArray(n.readBy) ? n.readBy : [];
      if (!n.readBy.includes(actorId)) n.readBy.push(actorId);
    });
    saveSuiteState();
    res.json({ ok: true });
  });

  app.post('/api/suite/admin/notifications/broadcast', requireAdmin, (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const message = String(b.message || '').trim();
    if (!title || !message) return res.status(400).json({ ok: false, error: 'ခေါင်းစဉ်နှင့် စာသား အပြည့်အစုံ ထည့်ပါ' });
    const item = pushUserNotification({
      targetPlatform: ['shop', 'studio', 'all'].includes(b.targetPlatform) ? b.targetPlatform : 'all',
      targetActorId: String(b.targetActorId || '').trim(),
      type: 'broadcast',
      severity: ['info', 'success', 'danger'].includes(b.severity) ? b.severity : 'info',
      title, message,
    });
    res.json({ ok: true, notification: item });
  });

  // =========================================================================
  // 11. GOOGLE PLAY-STYLE INTERSTITIAL ADS & DIRECT APK DOWNLOAD (SHOP & STUDIO)
  // =========================================================================
  app.post('/api/suite/admin/ads', requireAdmin, (req, res) => {
    const st = loadSuiteState();
    const b = req.body || {};
    st.ads = st.ads || { shop: {}, studio: {} };
    for (const pl of ['shop', 'studio']) {
      if (!b[pl]) continue;
      const cur = st.ads[pl] || {};
      const mediaUrl = b[pl].mediaBase64 ? saveBase64File(b[pl].mediaBase64, `ad_${pl}`) : String(b[pl].mediaUrl ?? cur.mediaUrl ?? '').trim();
      st.ads[pl] = {
        enabled: Boolean(b[pl].enabled),
        title: String(b[pl].title || cur.title || (pl === 'studio' ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App')).trim().slice(0, 80),
        developer: String(b[pl].developer || 'TIVO Official').trim().slice(0, 60),
        category: String(b[pl].category || (pl === 'studio' ? 'Video Tools' : 'Shopping')).trim().slice(0, 40),
        rating: String(b[pl].rating || '4.9').trim().slice(0, 10),
        size: String(b[pl].size || '15 MB').trim().slice(0, 20),
        headline: String(b[pl].headline || '').trim().slice(0, 220),
        mediaUrl,
        iconUrl: pl === 'studio' ? '/assets/images/studio-logo.png?v=4518' : '/assets/images/tivo-logo.png?v=4518',
        apkUrl: String(b[pl].apkUrl || (pl === 'studio' ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk')).trim(),
        countdownSec: Math.max(3, Math.min(30, Number(b[pl].countdownSec || 5))),
        maxPerDay: Math.max(1, Math.min(20, Number(b[pl].maxPerDay || 2))),
      };
    }
    saveSuiteState();
    res.json({ ok: true, ads: st.ads });
  });

  // 12. RELIABLE 1-TAP TIVO SHOP -> TIVO STUDIO ACCOUNT LINKED LOGIN (NEVER STUCK!)
  app.post('/api/suite/studio/shop-sso', (req, res) => {
    let u = authShop(req);
    if (!u && req.body?.identifier) {
      const ident = String(req.body.identifier || '').trim();
      const pw = String(req.body.password || '').trim();
      const cand = findShopUserByIdOrEmail(ident);
      if (!cand) return res.status(404).json({ ok: false, error: 'TIVO SHOP အကောင့် မတွေ့ပါ' });
      const hasPw = Boolean(cand.passwordHash || cand.password || cand.passHash);
      if (hasPw && !verifyActorPassword(cand, pw)) {
        return res.status(401).json({ ok: false, error: 'TIVO SHOP Password မမှန်ကန်ပါ' });
      }
      u = cand;
    }
    if (!u) return res.status(401).json({ ok: false, needCredentials: true, error: 'TIVO SHOP အကောင့် Email / TV-ID နှင့် Password ဖြင့် ဝင်ရောက်ပါ' });
    const c = core();
    const uid = String(u.userId || u.id || '');
    const email = String(u.email || '').trim().toLowerCase();
    c.studioAccounts = Array.isArray(c.studioAccounts) ? c.studioAccounts : [];
    c.studioSessions = c.studioSessions && typeof c.studioSessions === 'object' ? c.studioSessions : {};

    let sa = c.studioAccounts.find((a) =>
      String(a.linkedShopUserId || a.tivoUserId || '') === uid ||
      (email && String(a.email || '').toLowerCase() === email)
    );
    if (!sa) {
      const sid = 'ST-' + String(Math.floor(100000 + Math.random() * 899999));
      sa = {
        studioId: sid, id: sid,
        channelName: `${u.name || 'TIVO'} Studio`,
        name: `${u.name || 'TIVO'} Studio`,
        email: u.email || '',
        avatar: u.avatar || '/assets/images/studio-logo.png',
        linkedShopUserId: uid, tivoUserId: uid,
        loginProvider: 'tivo_shop',
        createdAt: new Date().toISOString(),
      };
      c.studioAccounts.push(sa);
    } else {
      sa.linkedShopUserId = uid;
      sa.tivoUserId = uid;
    }

    const token = 'st_' + crypto.randomBytes(24).toString('hex');
    sa.token = token;
    sa.sessionToken = token;
    c.studioSessions[token] = { studioId: sa.studioId || sa.id, createdAt: Date.now() };
    issueSuiteSession('studio', sa.studioId || sa.id, token);
    persistCore();

    const st = loadSuiteState();
    const sid = String(sa.studioId || sa.id);
    st.studioLinks[sid] = { shopUserId: uid, shopName: u.name || uid, linkedAt: new Date().toISOString() };
    saveSuiteState();

    res.json({ ok: true, token, studioAccount: { studioId: sid, channelName: sa.channelName || sa.name, email: sa.email, avatar: sa.avatar, linkedShopUserId: uid } });
  });

  // =========================================================================
  // 13. DIRECT GUARANTEED AUTH ENDPOINT FOR MINIMAL LOGIN (SHOP & STUDIO)
  // =========================================================================
  app.post('/api/suite/auth/direct', (req, res) => {
    const b = req.body || {};
    const platform = b.platform === 'studio' ? 'studio' : 'shop';
    const mode = b.mode === 'signup' ? 'signup' : 'login';
    const emailRaw = String(b.email || '').trim();
    const emailLow = emailRaw.toLowerCase();
    const password = String(b.password || '').trim();
    const name = String(b.name || '').trim().slice(0, 60);

    if (!emailRaw || !password) {
      return res.status(400).json({ ok: false, error: 'Email နှင့် စကားဝှက် အပြည့်အစုံ ထည့်သွင်းပါ' });
    }
    if (mode === 'signup' && password.length < 6) {
      return res.status(400).json({ ok: false, error: 'စကားဝှက်သည် အနည်းဆုံး ၆ လုံး ရှိရပါမည်' });
    }

    const c = core();
    const hashPw = (pw) => {
      if (bcrypt) { try { return bcrypt.hashSync(pw, 10); } catch (_) {} }
      const salt = crypto.randomBytes(12).toString('hex');
      return `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
    };

    if (platform === 'studio') {
      c.studioAccounts = Array.isArray(c.studioAccounts) ? c.studioAccounts : [];
      c.studioSessions = c.studioSessions && typeof c.studioSessions === 'object' ? c.studioSessions : {};

      if (mode === 'signup') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
          return res.status(400).json({ ok: false, error: 'Email လိပ်စာ ပုံစံမမှန်ပါ' });
        }
        if (findStudioByIdOrEmail(emailRaw)) {
          return res.status(409).json({ ok: false, error: 'ဤ Email ဖြင့် Studio အကောင့် ဖွင့်ထားပြီးသား ဖြစ်ပါသည်' });
        }
        const sid = 'ST-' + String(Math.floor(100000 + Math.random() * 899999));
        const token = 'st_' + crypto.randomBytes(24).toString('hex');
        const disp = name || emailRaw.split('@')[0];
        const acc = {
          studioId: sid, id: sid, channelName: disp, name: disp, email: emailLow,
          passwordHash: hashPw(password), avatar: '/assets/images/studio-logo.png',
          loginProvider: 'email', token, sessionToken: token,
          createdAt: new Date().toISOString(),
        };
        c.studioAccounts.push(acc);
        c.studioSessions[token] = { studioId: sid, createdAt: Date.now() };
        issueSuiteSession('studio', sid, token);
        persistCore();
        return res.json({ ok: true, token, account: { studioId: sid, channelName: disp, email: emailLow, avatar: acc.avatar } });
      }

      const acc = findStudioByIdOrEmail(emailRaw);
      if (!acc) return res.status(404).json({ ok: false, error: 'Studio အကောင့် မတွေ့ပါ — အကောင့်သစ်ဖွင့်ပါ' });
      if (!verifyActorPassword(acc, password)) {
        return res.status(401).json({ ok: false, error: 'စကားဝှက် (Password) မမှန်ကန်ပါ' });
      }
      const sid = String(acc.studioId || acc.id);
      const token = 'st_' + crypto.randomBytes(24).toString('hex');
      acc.token = token; acc.sessionToken = token;
      c.studioSessions[token] = { studioId: sid, createdAt: Date.now() };
      issueSuiteSession('studio', sid, token);
      persistCore();
      return res.json({ ok: true, token, account: { studioId: sid, channelName: acc.channelName || acc.name, email: acc.email, avatar: acc.avatar } });
    } else {
      c.users = Array.isArray(c.users) ? c.users : [];
      c.sessions = c.sessions && typeof c.sessions === 'object' ? c.sessions : {};

      if (mode === 'signup') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
          return res.status(400).json({ ok: false, error: 'Email လိပ်စာ ပုံစံမမှန်ပါ' });
        }
        if (findShopUserByIdOrEmail(emailRaw)) {
          return res.status(409).json({ ok: false, error: 'ဤ Email ဖြင့် အကောင့် ဖွင့်ထားပြီးသား ဖြစ်ပါသည်' });
        }
        const uid = 'TV-' + String(Math.floor(100000 + Math.random() * 899999));
        const token = 'tv_' + crypto.randomBytes(24).toString('hex');
        const disp = name || emailRaw.split('@')[0];
        const usr = {
          userId: uid, id: uid, name: disp, username: disp, email: emailLow,
          passwordHash: hashPw(password), balance: 0, avatar: '/assets/images/tivo-logo.png',
          provider: 'email', token, sessionToken: token,
          createdAt: new Date().toISOString(),
        };
        c.users.push(usr);
        c.sessions[token] = { userId: uid, createdAt: Date.now() };
        issueSuiteSession('shop', uid, token);
        persistCore();
        return res.json({ ok: true, token, user: { userId: uid, name: disp, email: emailLow, avatar: usr.avatar, balance: 0 } });
      }

      const usr = findShopUserByIdOrEmail(emailRaw);
      if (!usr) return res.status(404).json({ ok: false, error: 'အကောင့် မတွေ့ပါ — အကောင့်သစ်ဖွင့်ပါ' });
      if (!verifyActorPassword(usr, password)) {
        return res.status(401).json({ ok: false, error: 'စကားဝှက် (Password) မမှန်ကန်ပါ' });
      }
      const uid = String(usr.userId || usr.id);
      const token = 'tv_' + crypto.randomBytes(24).toString('hex');
      usr.token = token; usr.sessionToken = token;
      c.sessions[token] = { userId: uid, createdAt: Date.now() };
      issueSuiteSession('shop', uid, token);
      persistCore();
      return res.json({ ok: true, token, user: { userId: uid, name: usr.name || uid, email: usr.email, avatar: usr.avatar, balance: getUserBalance(usr) } });
    }
  });

  // =========================================================================
  // 14. REAL GOOGLE SIGN-IN & GOOGLE-ACCOUNT PASSWORD SETUP (SHOP & STUDIO)
  // =========================================================================
  const getGoogleClientId = () => {
    const c = core();
    return String(
      process.env.GOOGLE_CLIENT_ID ||
      process.env.GOOGLE_WEB_CLIENT_ID ||
      process.env.GSI_CLIENT_ID ||
      process.env.MY_GOOGLE_CLIENT_ID ||
      c.googleClientId ||
      c.settings?.googleClientId ||
      global.__tivoDiscoveredGoogleClientId ||
      ''
    ).trim();
  };

  app.get('/api/suite/auth/google-config', (req, res) => {
    const cid = getGoogleClientId();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, enabled: Boolean(cid), clientId: cid });
  });

  app.post('/api/suite/auth/google', async (req, res) => {
    const b = req.body || {};
    const platform = b.platform === 'studio' ? 'studio' : 'shop';
    const accessToken = String(b.accessToken || '').trim();
    const credential = String(b.credential || b.idToken || '').trim();
    if (!accessToken && !credential) return res.status(400).json({ ok: false, error: 'Google အတည်ပြုချက် မတွေ့ပါ' });

    try {
      let info = null;
      if (accessToken) {
        const vr = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const j = await vr.json();
        if (vr.ok && j?.email) info = j;
      }
      if (!info && credential) {
        const vr = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        const j = await vr.json();
        if (vr.ok && j?.email) {
          const expectedCid = getGoogleClientId();
          if (expectedCid && j.aud && j.aud !== expectedCid) {
            return res.status(401).json({ ok: false, error: 'Google Client ID မကိုက်ညီပါ' });
          }
          info = j;
        }
      }
      if (!info || !info.email) {
        return res.status(401).json({ ok: false, error: 'Google အတည်ပြုချက် မအောင်မြင်ပါ' });
      }
      const email = String(info.email || '').trim().toLowerCase();
      const dispName = String(info.name || email.split('@')[0]).trim().slice(0, 60);
      const pic = String(info.picture || '').trim();
      const googleSub = String(info.sub || '').trim();
      const c = core();

      if (platform === 'studio') {
        c.studioAccounts = Array.isArray(c.studioAccounts) ? c.studioAccounts : [];
        c.studioSessions = c.studioSessions && typeof c.studioSessions === 'object' ? c.studioSessions : {};
        let acc = findStudioByIdOrEmail(email);
        if (!acc) {
          const sid = 'ST-' + String(Math.floor(100000 + Math.random() * 899999));
          acc = {
            studioId: sid, id: sid, channelName: dispName, name: dispName, email,
            googleId: googleSub, loginProvider: 'google',
            avatar: pic || '/assets/images/studio-logo.png',
            createdAt: new Date().toISOString(),
          };
          c.studioAccounts.push(acc);
        } else {
          if (!acc.googleId) acc.googleId = googleSub;
          if (!acc.avatar && pic) acc.avatar = pic;
        }
        const sid = String(acc.studioId || acc.id);
        const token = 'st_' + crypto.randomBytes(24).toString('hex');
        acc.token = token; acc.sessionToken = token;
        c.studioSessions[token] = { studioId: sid, createdAt: Date.now() };
        issueSuiteSession('studio', sid, token);
        persistCore();
        const hasPassword = Boolean(acc.passwordHash || acc.password || acc.passHash);
        return res.json({ ok: true, token, needsPassword: !hasPassword, account: { studioId: sid, channelName: acc.channelName || acc.name, email, avatar: acc.avatar } });
      } else {
        c.users = Array.isArray(c.users) ? c.users : [];
        c.sessions = c.sessions && typeof c.sessions === 'object' ? c.sessions : {};
        let usr = findShopUserByIdOrEmail(email);
        if (!usr) {
          const uid = 'TV-' + String(Math.floor(100000 + Math.random() * 899999));
          usr = {
            userId: uid, id: uid, name: dispName, username: dispName, email,
            googleId: googleSub, provider: 'google', balance: 0,
            avatar: pic || '/assets/images/tivo-logo.png',
            createdAt: new Date().toISOString(),
          };
          c.users.push(usr);
        } else {
          if (!usr.googleId) usr.googleId = googleSub;
          if (!usr.avatar && pic) usr.avatar = pic;
        }
        const uid = String(usr.userId || usr.id);
        const token = 'tv_' + crypto.randomBytes(24).toString('hex');
        usr.token = token; usr.sessionToken = token;
        c.sessions[token] = { userId: uid, createdAt: Date.now() };
        issueSuiteSession('shop', uid, token);
        persistCore();
        const hasPassword = Boolean(usr.passwordHash || usr.password || usr.passHash);
        return res.json({ ok: true, token, needsPassword: !hasPassword, user: { userId: uid, name: usr.name || uid, email, avatar: usr.avatar } });
      }
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Google ဆာဗာ ချိတ်ဆက်မှု အမှားဖြစ်နေပါသည်' });
    }
  });

  app.post('/api/suite/auth/set-password', (req, res) => {
    const sa = authStudio(req), u = authShop(req);
    const actor = sa || u;
    if (!actor) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ရောက်ရန် လိုအပ်ပါသည်' });

    const newPw = String(req.body?.password || '').trim();
    const curPw = String(req.body?.currentPassword || '').trim();
    if (newPw.length < 6) return res.status(400).json({ ok: false, error: 'စကားဝှက်သည် အနည်းဆုံး ၆ လုံး ရှိရပါမည်' });

    const hasExisting = Boolean(actor.passwordHash || actor.password || actor.passHash);
    if (hasExisting && curPw && !verifyActorPassword(actor, curPw)) {
      return res.status(403).json({ ok: false, error: 'လက်ရှိစကားဝှက် မမှန်ကန်ပါ' });
    }
    if (hasExisting && !curPw) {
      return res.status(400).json({ ok: false, error: 'စကားဝှက်ပြောင်းရန် လက်ရှိစကားဝှက် ထည့်ပါ' });
    }

    let hashed = '';
    if (bcrypt) { try { hashed = bcrypt.hashSync(newPw, 10); } catch (_) {} }
    if (!hashed) {
      const salt = crypto.randomBytes(12).toString('hex');
      hashed = `${salt}:${crypto.scryptSync(newPw, salt, 64).toString('hex')}`;
    }
    actor.passwordHash = hashed;
    if ('password' in actor) delete actor.password;
    persistCore();
    res.json({ ok: true, message: 'အကောင့်စကားဝှက် သတ်မှတ်ပြီးပါပြီ' });
  });
}

module.exports = { createGeoBlockMiddleware, mountTivoSuiteEngine };
