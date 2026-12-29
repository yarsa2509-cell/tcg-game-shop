'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'v52-state.json');
const LEGACY_FILES = [
  path.join(DATA_DIR, 'v51-state.json'),
  path.join(DATA_DIR, 'v50-state.json'),
  path.join(DATA_DIR, 'v48-state.json'),
];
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
  newyear:      { id: 'newyear',      nameMy: 'နှစ်သစ်ကူး အထူးဒီဇိုင်း',     nameEn: 'New Year Gold',          accent: '#FACC15', accent2: '#2563EB', glow: 'rgba(250,204,21,0.34)', badge: 'NEW YEAR' },
  union_love:   { id: 'union_love',   nameMy: 'ဖေဖော်ဝါရီ အထူးဒီဇိုင်း',      nameEn: 'February Rose & Indigo', accent: '#FB7185', accent2: '#6366F1', glow: 'rgba(251,113,133,0.32)', badge: 'FEB SPECIAL' },
  spring_gold:  { id: 'spring_gold',  nameMy: 'တပေါင်း/နွေဦး ရွှေရောင်',       nameEn: 'Golden Spring',          accent: '#F59E0B', accent2: '#EA580C', glow: 'rgba(245,158,11,0.32)', badge: 'SPRING' },
  thingyan:     { id: 'thingyan',     nameMy: 'သင်္ကြန် ရေသဘင် အထူးဒီဇိုင်း',  nameEn: 'Thingyan Water Fest',    accent: '#06B6D4', accent2: '#FACC15', glow: 'rgba(6,182,212,0.38)',   badge: 'THINGYAN' },
  kason:        { id: 'kason',        nameMy: 'ကဆုန်လပြည့် စိမ်းလန်းဒီဇိုင်း', nameEn: 'Kason Emerald',          accent: '#10B981', accent2: '#0EA5E9', glow: 'rgba(16,185,129,0.32)',  badge: 'KASON' },
  monsoon:      { id: 'monsoon',      nameMy: 'မိုးရာသီ နီလာရောင်',           nameEn: 'Monsoon Sapphire',       accent: '#38BDF8', accent2: '#2563EB', glow: 'rgba(56,189,248,0.34)',  badge: 'MONSOON' },
  waso:         { id: 'waso',         nameMy: 'ဝါဆိုလ ခရမ်းရောင်ဒီဇိုင်း',     nameEn: 'Waso Royal Violet',      accent: '#A855F7', accent2: '#3B82F6', glow: 'rgba(168,85,247,0.34)',  badge: 'WASO' },
  harvest:      { id: 'harvest',      nameMy: 'တော်သလင်း မြစိမ်းရောင်',       nameEn: 'Jade Season',            accent: '#14B8A6', accent2: '#2563EB', glow: 'rgba(20,184,166,0.32)',  badge: 'AUTUMN' },
  thadingyut:   { id: 'thadingyut',   nameMy: 'သီတင်းကျွတ် မီးထွန်းပွဲတော်',   nameEn: 'Thadingyut Lights',      accent: '#F59E0B', accent2: '#E11D48', glow: 'rgba(245,158,11,0.38)',  badge: 'THADINGYUT' },
  tazaungdaing: { id: 'tazaungdaing', nameMy: 'တန်ဆောင်တိုင် မီးပုံးပျံပွဲ',    nameEn: 'Tazaungdaing Lantern',   accent: '#F97316', accent2: '#A855F7', glow: 'rgba(249,115,22,0.36)',  badge: 'LANTERN FEST' },
  christmas:    { id: 'christmas',    nameMy: 'ခရစ္စမတ်နှင့် ဆောင်းရာသီ',      nameEn: 'Christmas & Winter',     accent: '#EF4444', accent2: '#10B981', glow: 'rgba(239,68,68,0.36)',   badge: 'XMAS' },
  winter_pro:   { id: 'winter_pro',   nameMy: 'ဆောင်းရာသီ နှင်းပြာရောင်',      nameEn: 'Winter Frost Blue',      accent: '#38BDF8', accent2: '#1D4ED8', glow: 'rgba(56,189,248,0.34)',  badge: 'WINTER' },
};

function detectActiveTheme(overrideId) {
  if (overrideId && overrideId !== 'auto' && SEASONAL_THEMES[overrideId]) return { ...SEASONAL_THEMES[overrideId], mode: 'manual' };
  const now = new Date(), m = now.getMonth() + 1, d = now.getDate();
  let key = 'winter_pro';
  if ((m === 12 && d >= 28) || (m === 1 && d <= 7)) key = 'newyear';
  else if (m === 12 && d >= 18 && d <= 27) key = 'christmas';
  else if (m === 4 && d >= 10 && d <= 20) key = 'thingyan';
  else if (m === 2 && d >= 10 && d <= 16) key = 'union_love';
  else if (m === 10 && d >= 12 && d <= 28) key = 'thadingyut';
  else if (m === 11 && d >= 10 && d <= 26) key = 'tazaungdaing';
  else {
    const map = { 1: 'winter_pro', 2: 'union_love', 3: 'spring_gold', 4: 'thingyan', 5: 'kason', 6: 'monsoon', 7: 'waso', 8: 'monsoon', 9: 'harvest', 10: 'thadingyut', 11: 'tazaungdaing', 12: 'winter_pro' };
    key = map[m] || 'winter_pro';
  }
  return { ...SEASONAL_THEMES[key], mode: 'auto', month: m, day: d };
}

const DEFAULT_STATE = () => ({
  version: '63.1.0',
  adminPermissions: {
    blueMarkTrialEnabled: true,
    blueMarkPromoBannerEnabled: true,
    blueMarkPaidRenewalEnabled: true,
    blueMarkRequireFaceScan: true,
    blueMarkRequireNameMatch: true,
    blueMarkRequireSecurityPin: true,
    blueMarkAutoApproveTrial: false,
    blueMarkMinAge: 16,
    blueMarkTrialDays: 30,
    blueMarkPaidDays: 30,
    blueMarkPaidPriceMmk: 15000,
    creatorRewardEnabled: true,
    rewardMmkPer1kViews: 1500,
    rewardMmkPer100Likes: 500,
    videoUploadsEnabled: true,
    requireLinkedShopForLive: true,
    giftExchangeEnabled: true,
    giftExchangeAutoApprove: false,
    giftExchangeRatePercent: 90,
    giftExchangeMinMmk: 1000,
    shopBankWithdrawEnabled: true,
    withdrawMinMmk: 10000,
    withdrawMaxDailyMmk: 500000,
    withdrawFeePercent: 5,
    diamondUcGiftsEnabled: true,
    aiVoiceEnabled: true,
    adsEnabled: true,
    liveStreamingEnabled: true,
    reportsEnabled: true,
    appealsEnabled: true,
    seasonalThemeEnabled: true,
  },
  themeConfig: { override: 'auto', enableSeasonalButtons: true },
  adSettings: { enabled: true, dailyLimit: 2, autoShowInstallCardOnEnd: true, strictPlatformIsolation: true, hideSelfDownloadInNativeApp: true },
  ads: [
    {
      id: 'ad-shop-official', platform: 'shop', surface: 'web', placement: 'interstitial', active: true,
      title: 'TIVO SHOP Official App',
      subtitle: 'ဂိမ်းစိန်၊ UC၊ AI နှင့် Live ကြည့်ရှုမှု အမြန်ဆုံးသုံးရန်',
      promoHeadline: 'TIVO SHOP တရားဝင် Android App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image', mediaUrl: '/assets/images/og-banner.png?v=520', appIconUrl: '/assets/images/tivo-logo.png?v=520',
      appRating: '4.9', appCategory: 'Shopping', appDeveloper: 'TIVO Official', appSize: '14 MB',
      skipSeconds: 5, ctaLabel: 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်', ctaUrl: '/',
      fileLabel: 'သွင်းရန်', fileUrl: '/api/v48/download-shop-apk', fileName: 'TIVO-SHOP.apk',
      impressions: 0, clicks: 0, createdAt: new Date().toISOString(),
    },
    {
      id: 'ad-studio-official', platform: 'studio', surface: 'web', placement: 'interstitial', active: true,
      title: 'TIVO STUDIO Official App',
      subtitle: '1080p60 Live၊ Video Highlights နှင့် ဖုန်း ၂ လုံးချိတ် စနစ်',
      promoHeadline: 'TIVO STUDIO တရားဝင် Broadcaster App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image', mediaUrl: '/assets/images/studio-og.png?v=520', appIconUrl: '/assets/images/studio-logo.png?v=520',
      appRating: '4.9', appCategory: 'Video Tools', appDeveloper: 'TIVO STUDIO Official', appSize: '15 MB',
      skipSeconds: 5, ctaLabel: 'Live Studio ဖွင့်မည်', ctaUrl: '/studio.html',
      fileLabel: 'သွင်းရန်', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk',
      impressions: 0, clicks: 0, createdAt: new Date().toISOString(),
    },
  ],
  geoRules: {
    enabled: false, mode: 'blacklist', countries: [], regions: [], blockedIps: [], allowlistIps: [],
    blockMessageMy: 'သင့်ဒေသ/နိုင်ငံမှ ဤဝန်ဆောင်မှုကို ဝင်ရောက်အသုံးပြုခွင့် ယာယီပိတ်ထားပါသည်။',
    blockMessageEn: 'Access from your country or region is restricted by administrator policy.',
  },
  videos: [],
  followGraph: {},
  blueMarkQueue: [],
  blueMarkRecords: {},
  blueMarkTrialClaims: {}, // Permanent one-time lock by actorId, email & deviceHash!
  giftCatalog: DEFAULT_GIFTS,
  gameGiftCatalog: DEFAULT_GAME_GIFTS,
  aiVoiceConfig: { enabled: true, defaultLang: 'my-MM', rate: 1.0, pitch: 1.0, announceGameGifts: true },
  creatorGiftConfigs: {},
  creatorBalances: {},
  creatorBlockedViewers: {},
  giftExchanges: [],
  shopWithdrawals: [],
  giftOrders: [],
  giftLedger: [],
  tempBans: {},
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
  const srcFile = fs.existsSync(STATE_FILE) ? STATE_FILE : LEGACY_FILES.find((f) => fs.existsSync(f));
  try {
    if (srcFile) {
      const raw = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
      const def = DEFAULT_STATE();
      state = {
        ...def, ...raw, version: '63.1.0',
        adminPermissions: { ...def.adminPermissions, ...(raw.adminPermissions || {}) },
        themeConfig: { ...def.themeConfig, ...(raw.themeConfig || {}) },
        adSettings: { ...def.adSettings, ...(raw.adSettings || {}) },
        geoRules: { ...def.geoRules, ...(raw.geoRules || {}) },
        aiVoiceConfig: { ...def.aiVoiceConfig, ...(raw.aiVoiceConfig || {}) },
        ads: Array.isArray(raw.ads) ? raw.ads : def.ads,
        videos: Array.isArray(raw.videos) ? raw.videos : [],
        followGraph: raw.followGraph || {},
        giftCatalog: Array.isArray(raw.giftCatalog) && raw.giftCatalog.length ? raw.giftCatalog : def.giftCatalog,
        gameGiftCatalog: Array.isArray(raw.gameGiftCatalog) && raw.gameGiftCatalog.length ? raw.gameGiftCatalog : def.gameGiftCatalog,
        blueMarkQueue: Array.isArray(raw.blueMarkQueue) ? raw.blueMarkQueue : [],
        blueMarkRecords: raw.blueMarkRecords || {},
        blueMarkTrialClaims: raw.blueMarkTrialClaims || {},
        creatorGiftConfigs: raw.creatorGiftConfigs || {},
        creatorBalances: raw.creatorBalances || {},
        creatorBlockedViewers: raw.creatorBlockedViewers || {},
        giftExchanges: Array.isArray(raw.giftExchanges) ? raw.giftExchanges : [],
        shopWithdrawals: Array.isArray(raw.shopWithdrawals) ? raw.shopWithdrawals : [],
        giftOrders: Array.isArray(raw.giftOrders) ? raw.giftOrders : [],
        giftLedger: Array.isArray(raw.giftLedger) ? raw.giftLedger : [],
        tempBans: raw.tempBans || {},
        reports: Array.isArray(raw.reports) ? raw.reports : [],
        appeals: Array.isArray(raw.appeals) ? raw.appeals : [],
        adminAlerts: Array.isArray(raw.adminAlerts) ? raw.adminAlerts : [],
      };
      if (srcFile !== STATE_FILE) saveState();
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

function getCreatorBal(studioId) {
  const st = getState();
  if (!st.creatorBalances[studioId]) {
    st.creatorBalances[studioId] = { availableMmk: 0, giftEarnedMmk: 0, viewLikeEarnedMmk: 0, totalEarnedMmk: 0, exchangedToShopMmk: 0, totalViews: 0, totalLikes: 0, rewardedViews: 0, rewardedLikes: 0 };
  }
  const b = st.creatorBalances[studioId];
  b.giftEarnedMmk = Number(b.giftEarnedMmk || 0);
  b.viewLikeEarnedMmk = Number(b.viewLikeEarnedMmk || 0);
  b.totalViews = Number(b.totalViews || 0);
  b.totalLikes = Number(b.totalLikes || 0);
  b.rewardedViews = Number(b.rewardedViews || 0);
  b.rewardedLikes = Number(b.rewardedLikes || 0);
  return b;
}

function creditCreatorEngagement(studioId, addViews = 0, addLikes = 0) {
  if (!studioId) return;
  const st = getState(), perm = st.adminPermissions, b = getCreatorBal(studioId);
  b.totalViews += Math.max(0, Number(addViews || 0));
  b.totalLikes += Math.max(0, Number(addLikes || 0));
  if (!perm.creatorRewardEnabled) return;
  const vBlocks = Math.floor((b.totalViews - b.rewardedViews) / 1000);
  if (vBlocks > 0) {
    const e = vBlocks * Number(perm.rewardMmkPer1kViews || 1500);
    b.rewardedViews += vBlocks * 1000; b.viewLikeEarnedMmk += e; b.availableMmk += e; b.totalEarnedMmk += e;
  }
  const lBlocks = Math.floor((b.totalLikes - b.rewardedLikes) / 100);
  if (lBlocks > 0) {
    const e = lBlocks * Number(perm.rewardMmkPer100Likes || 500);
    b.rewardedLikes += lBlocks * 100; b.viewLikeEarnedMmk += e; b.availableMmk += e; b.totalEarnedMmk += e;
  }
}

function pushAdminAlert(io, { type, severity = 'info', title, detail, refId = '' }) {
  const st = getState();
  const item = { id: `ALR-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`, type, severity, title, detail, refId, read: false, createdAt: new Date().toISOString() };
  st.adminAlerts.unshift(item); st.adminAlerts = st.adminAlerts.slice(0, 150); saveState();
  if (io) io.emit('admin:v52-alert', item);
  return item;
}

function sweepExpirations(db, saveDB) {
  const st = getState(), now = Date.now();
  let dbDirty = false, stDirty = false;
  for (const [actorId, rec] of Object.entries(st.blueMarkRecords || {})) {
    if (rec && rec.active && rec.expiresAt && now >= Date.parse(rec.expiresAt)) {
      rec.active = false; rec.expiredAt = new Date().toISOString(); stDirty = true;
      if (rec.actorType === 'studio' || actorId.startsWith('ST-')) { const sa = (db.studioAccounts || []).find((a) => a.studioId === actorId); if (sa && sa.studioVerified) { sa.studioVerified = false; dbDirty = true; } }
      else { const u = (db.users || []).find((x) => x.userId === actorId); if (u && (u.verified || u.blueMark)) { u.verified = false; u.blueMark = false; dbDirty = true; } }
    }
  }
  for (const [accId, info] of Object.entries(st.tempBans || {})) {
    if (info && info.untilMs && now >= Number(info.untilMs)) {
      if (accId.startsWith('ST-')) { const sa = (db.studioAccounts || []).find((a) => a.studioId === accId); if (sa && sa.banned) { sa.banned = false; sa.banReason = ''; sa.bannedUntil = null; dbDirty = true; } }
      else { const u = (db.users || []).find((x) => x.userId === accId); if (u && u.banned) { u.banned = false; u.banReason = ''; u.bannedUntil = null; dbDirty = true; } }
      delete st.tempBans[accId]; stDirty = true;
    }
  }
  if (dbDirty && typeof saveDB === 'function') saveDB();
  if (stDirty) saveState();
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
    const [base, bitsStr] = r.split('/'), bits = Number(bitsStr);
    if (!Number.isFinite(bits) || bits < 0 || bits > 32) return false;
    const toNum = (addr) => { const ps = addr.split('.').map(Number); if (ps.length !== 4 || ps.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null; return (((ps[0] << 24) >>> 0) + (ps[1] << 16) + (ps[2] << 8) + ps[3]) >>> 0; };
    const a = toNum(ip), b = toNum(base); if (a === null || b === null) return false;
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
    const ctrl = new AbortController(), tmr = setTimeout(() => ctrl.abort(), 1400);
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
  const c = String(country || '').trim().toUpperCase(), rText = String(region || '').trim().toLowerCase();
  const countries = (rules.countries || []).map((x) => String(x || '').trim().toUpperCase()).filter(Boolean);
  const regions = (rules.regions || []).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);
  const cMatch = Boolean(c && countries.includes(c)), rMatch = Boolean(rText && regions.some((rg) => rText.includes(rg)));
  if (rules.mode === 'whitelist') {
    if (!c && !countries.length) return { blocked: false, reason: 'No whitelist countries' };
    if (cMatch || rMatch) return { blocked: false, reason: 'Matched whitelist' };
    return { blocked: true, reason: c ? `Country ${c} not in whitelist` : 'Unknown country blocked' };
  }
  if (cMatch) return { blocked: true, reason: `Country blocked (${c})` };
  if (rMatch) return { blocked: true, reason: `Region blocked (${region})` };
  return { blocked: false, reason: 'Allowed' };
}

function isGeoExemptPath(pathname) {
  const p = String(pathname || '').toLowerCase();
  return p === '/admin' || p === '/admin.html' || p.startsWith('/api/admin') || p.startsWith('/api/v52/admin') || p.startsWith('/css/admin') || p.startsWith('/js/admin') || p.startsWith('/js/tivo-v52-admin') || p.startsWith('/assets/') || p === '/favicon.ico';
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
      return res.status(451).send(`<!DOCTYPE html><html lang="my"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Access Restricted</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#060A14;color:#F8FAFC;font-family:system-ui,'Noto Sans Myanmar',sans-serif;padding:20px;text-align:center}.card{max-width:440px;width:100%;background:#0F172A;border-radius:18px;padding:28px}</style></head><body><div class="card"><h2>ဝင်ရောက်ခွင့် ပိတ်ပင်ထားပါသည်</h2><p>${msgMy}</p><p style="color:#94A3B8;font-size:13px;">${msgEn}</p></div></body></html>`);
    } catch (_) { return next(); }
  };
}

async function checkSocketGeo(socket) {
  const rules = getState().geoRules;
  if (!rules || !rules.enabled) return { blocked: false };
  return evaluateGeoRules(await resolveGeo(socket), rules);
}

function saveBase64Asset(dataUrl, prefix = 'v52', allowedExts = ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'apk', 'pdf', 'zip']) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/i);
  if (!m) return null;
  const mime = m[1].toLowerCase(), buf = Buffer.from(m[2], 'base64');
  if (buf.length > 52 * 1024 * 1024) throw new Error('File too large (max 50MB)');
  const map = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'application/vnd.android.package-archive': 'apk', 'application/octet-stream': 'bin', 'application/pdf': 'pdf', 'application/zip': 'zip' };
  const ext = map[mime] || 'bin';
  if (ext !== 'bin' && !allowedExts.includes(ext)) throw new Error(`Unsupported file type: ${mime}`);
  ensureDir(UPLOAD_DIR);
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { url: `/uploads/${name}`, fileName: name, sizeBytes: buf.length };
}

function buildUnifiedSlipsLedger(db, st) {
  const all = [];
  const pushRec = (src, id, userId, userName, amountMmk, bankName, txId, status, slipUrl, createdAt, direction = 'IN') => {
    all.push({ source: src, id, userId: userId || '', userName: userName || '', amountMmk: Number(amountMmk || 0), bankName: bankName || '', txId: String(txId || '').trim(), status: status || 'PENDING', slipUrl: slipUrl || '', createdAt: createdAt || '', direction });
  };
  (db.deposits || []).forEach((d) => pushRec('Wallet Deposit', d.id, d.userId, d.userName || d.userId, d.amountMmk, d.bankName, d.txId || d.transactionId, d.status, d.slipUrl, d.createdAt, 'IN'));
  (db.orders || []).filter((o) => o.txId || o.transactionId).forEach((o) => pushRec('Store Order', o.id, o.userId, o.userName || o.userId, o.priceMmk || o.amountMmk, o.bankName, o.txId || o.transactionId, o.status, o.slipUrl, o.createdAt, 'IN'));
  (st.giftOrders || []).forEach((g) => pushRec('Live Gift Slip', g.id, g.senderId, g.senderName, g.amountMmk, g.bankName, g.txId, g.status, g.slipUrl, g.createdAt, 'IN'));
  (st.blueMarkQueue || []).filter((b) => b.txId).forEach((b) => pushRec('Blue Mark Slip', b.id, b.actorId, b.channelName, b.paidAmountMmk, b.bankName, b.txId, b.status, b.slipUrl, b.createdAt, 'IN'));
  (st.giftExchanges || []).forEach((e) => pushRec('Gift → SHOP Wallet', e.id, e.shopUserId, `${e.channelName} → ${e.shopUserId}`, e.netToShopMmk, 'TIVO Wallet', e.id, e.status, '', e.createdAt, 'TRANSFER'));
  (st.shopWithdrawals || []).forEach((w) => pushRec('Bank Withdrawal', w.id, w.userId, `${w.userName} (${w.accountNumber})`, w.netMmk, w.bankName, w.id, w.status, '', w.createdAt, 'OUT'));

  all.sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0));
  const txCounts = {};
  all.filter((r) => r.direction === 'IN' && r.txId.length >= 4).forEach((r) => { const k = r.txId.toLowerCase(); txCounts[k] = (txCounts[k] || 0) + 1; });
  const suspicious = [];
  all.filter((r) => r.direction === 'IN').forEach((r) => {
    const reasons = []; const tk = r.txId.toLowerCase();
    if (tk && txCounts[tk] > 1) reasons.push(`Duplicate TX ID (${txCounts[tk]}x)`);
    if (r.amountMmk >= 200000) reasons.push(`High Amount (${r.amountMmk.toLocaleString()} MMK)`);
    if (r.txId && r.txId.length < 6) reasons.push('Short TX ID');
    if (r.txId && /^(\d)\1{4,}$/.test(r.txId)) reasons.push('Repeated digits TX');
    if (reasons.length) suspicious.push({ ...r, reasons });
  });
  return { unifiedSlips: all.slice(0, 120), suspiciousSlips: suspicious.slice(0, 60) };
}

function activateBlueMark(db, saveDB, st, { actorId, actorType, days, plan, faceScanUrl, age, gender, city, pinHash }) {
  const now = Date.now(), durDays = Math.max(1, Number(days || 30));
  const expiresAt = new Date(now + durDays * 86400000).toISOString();
  const prev = st.blueMarkRecords[actorId] || {};
  st.blueMarkRecords[actorId] = {
    ...prev, actorId, actorType, plan: plan || 'trial_30d',
    freeTrialUsed: Boolean(prev.freeTrialUsed || plan === 'trial_30d'),
    active: true, startedAt: new Date(now).toISOString(), expiresAt,
    faceScanUrl: faceScanUrl || prev.faceScanUrl || '', age: age || prev.age || 0,
    gender: gender || prev.gender || '', city: city || prev.city || '', pinHash: pinHash || prev.pinHash || '',
  };
  if (plan === 'trial_30d') st.blueMarkTrialClaims[actorId] = { claimedAt: new Date(now).toISOString() };
  if (actorType === 'studio' || actorId.startsWith('ST-')) {
    const sa = (db.studioAccounts || []).find((a) => a.studioId === actorId);
    if (sa) { sa.studioVerified = true; saveDB(); }
  } else {
    const u = (db.users || []).find((x) => x.userId === actorId);
    if (u) { u.verified = true; u.blueMark = true; saveDB(); }
  }
  saveState();
  return st.blueMarkRecords[actorId];
}

function mountV52Routes(app, io, hooks = {}) {
  loadState();
  const {
    requireAdmin = (req, res, next) => res.status(401).json({ ok: false, error: 'Admin auth required' }),
    getDb = () => ({}),
    saveDB = () => {},
    getAuthUser = () => null,
    getAuthStudioAccount = () => null,
  } = hooks;

  setInterval(() => { try { sweepExpirations(getDb() || {}, saveDB); } catch (_) {} }, 60 * 1000);
  app.use((req, res, next) => {
    try { sweepExpirations(getDb() || {}, saveDB); } catch (_) {}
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

  // ---------------- 1. GUARANTEED PROFILE RESOLVER (FIXES "Member / ID: -" PERMANENTLY!) ----------------
  app.get('/api/v52/me', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), db = getDb() || {}, st = getState();
    res.setHeader('Cache-Control', 'no-store');
    if (u) {
      const { passwordHash, password, ...safeU } = u;
      const bmRec = st.blueMarkRecords[u.userId] || null;
      return res.json({
        ok: true, kind: 'user',
        user: {
          ...safeU,
          userId: u.userId || u.id || u.uid || '',
          name: u.name || u.displayName || u.username || 'Member',
          email: u.email || '',
          phone: u.phone || '',
          walletBalanceMmk: Number(u.walletBalanceMmk || u.balanceMmk || u.wallet || 0),
          verified: Boolean(u.verified || u.blueMark || bmRec?.active),
        },
      });
    }
    if (sa) {
      const { passwordHash, password, ...safeS } = sa;
      const linkedU = (db.users || []).find((x) => (sa.linkedTivoUserId && x.userId === sa.linkedTivoUserId) || x.email === sa.email);
      const followers = st.followGraph[sa.studioId] || [];
      const followingCount = Object.values(st.followGraph || {}).reduce((acc, arr) => acc + (Array.isArray(arr) && arr.some((f) => f.userId === sa.studioId) ? 1 : 0), 0);
      const myVids = (st.videos || []).filter((v) => v.ownerId === sa.studioId);
      return res.json({
        ok: true, kind: 'studio',
        studioAccount: {
          ...safeS,
          followersCount: followers.length,
          followingCount,
          videosCount: myVids.length,
          totalVideoHearts: myVids.reduce((s, v) => s + (v.likedBy || []).length, 0),
          linkedShopUserId: linkedU ? linkedU.userId : (sa.linkedTivoUserId || ''),
        },
      });
    }
    res.status(401).json({ ok: false, error: 'Not logged in' });
  });

  
  // === V63_UNIFIED_NOTIFS_AND_RELEASES_START ===
  const pushUserNotification = ({ targetPlatform = 'all', targetActorId = '', type = 'system', severity = 'info', title, message }) => {
    const st = getState();
    st.userNotifications = Array.isArray(st.userNotifications) ? st.userNotifications : [];
    const item = {
      id: 'NTF-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      targetPlatform, targetActorId: String(targetActorId || '').trim(),
      type, severity, title: String(title || '').slice(0, 100), message: String(message || '').slice(0, 320),
      readBy: [], createdAt: new Date().toISOString(),
    };
    st.userNotifications.unshift(item);
    st.userNotifications = st.userNotifications.slice(0, 200);
    saveState();
    if (io) io.emit('v63:notification', item);
    return item;
  };

  app.get('/api/v52/notifications', (req, res) => {
    const st = getState(), u = getAuthUser(req), sa = getAuthStudioAccount(req);
    const pl = String(req.query.platform || (sa ? 'studio' : 'shop')).toLowerCase();
    const actorId = sa ? sa.studioId : (u ? (u.userId || u.id || '') : 'guest');
    const list = (st.userNotifications || []).filter((n) => {
      const pOk = n.targetPlatform === 'all' || n.targetPlatform === pl;
      const aOk = !n.targetActorId || n.targetActorId === actorId;
      return pOk && aOk;
    }).slice(0, 40).map((n) => ({
      id: n.id, type: n.type, severity: n.severity, title: n.title, message: n.message,
      createdAt: n.createdAt, read: Array.isArray(n.readBy) && n.readBy.includes(actorId),
    }));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, notifications: list, unreadCount: list.filter((x) => !x.read).length });
  });

  app.post('/api/v52/notifications/read-all', (req, res) => {
    const st = getState(), u = getAuthUser(req), sa = getAuthStudioAccount(req);
    const actorId = sa ? sa.studioId : (u ? (u.userId || u.id || '') : 'guest');
    (st.userNotifications || []).forEach((n) => {
      n.readBy = Array.isArray(n.readBy) ? n.readBy : [];
      if (!n.readBy.includes(actorId)) n.readBy.push(actorId);
    });
    saveState();
    res.json({ ok: true });
  });

  app.post('/api/v52/admin/notifications/broadcast', requireAdmin, (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim(), message = String(b.message || '').trim();
    if (!title || !message) return res.status(400).json({ ok: false, error: 'ခေါင်းစဉ်နှင့် စာသား ထည့်ပါ' });
    const item = pushUserNotification({
      targetPlatform: ['shop', 'studio', 'all'].includes(b.targetPlatform) ? b.targetPlatform : 'all',
      targetActorId: String(b.targetActorId || '').trim(),
      type: 'broadcast', severity: ['info', 'success', 'danger'].includes(b.severity) ? b.severity : 'info',
      title, message,
    });
    res.json({ ok: true, notification: item });
  });

  app.get('/api/v52/release-info', (req, res) => {
    const st = getState();
    st.manualReleases = st.manualReleases || {
      shop:   { enabled: false, releaseId: '', latestVersion: '63.1.0', title: 'TIVO SHOP v63.1.0', notes: '', apkUrl: '/api/v48/download-shop-apk' },
      studio: { enabled: false, releaseId: '', latestVersion: '63.1.0', title: 'TIVO STUDIO v63.1.0', notes: '', apkUrl: '/api/v48/download-studio-apk' },
    };
    const pl = String(req.query.platform || 'shop').toLowerCase();
    res.setHeader('Cache-Control', 'no-store');
    if (pl === 'all') return res.json({ ok: true, releases: st.manualReleases });
    res.json({ ok: true, release: pl === 'studio' ? st.manualReleases.studio : st.manualReleases.shop });
  });

  app.post('/api/v52/admin/release-info', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {}, rid = 'REL-' + Date.now();
    const shVer = String(b.shop?.latestVersion || '63.1.0').slice(0, 24);
    const stVer = String(b.studio?.latestVersion || '63.1.0').slice(0, 24);
    st.manualReleases = {
      shop:   { enabled: Boolean(b.shop?.enabled), releaseId: b.shop?.enabled ? rid : '', latestVersion: shVer, title: 'TIVO SHOP v' + shVer, notes: String(b.shop?.notes || '').slice(0, 240), apkUrl: String(b.shop?.apkUrl || '/api/v48/download-shop-apk').trim(), updatedAt: new Date().toISOString() },
      studio: { enabled: Boolean(b.studio?.enabled), releaseId: b.studio?.enabled ? rid : '', latestVersion: stVer, title: 'TIVO STUDIO v' + stVer, notes: String(b.studio?.notes || '').slice(0, 240), apkUrl: String(b.studio?.apkUrl || '/api/v48/download-studio-apk').trim(), updatedAt: new Date().toISOString() },
    };
    saveState();
    if (st.manualReleases.shop.enabled) {
      pushUserNotification({ targetPlatform: 'shop', type: 'update', severity: 'info', title: 'TIVO SHOP အပ်ဒိတ်အသစ် (v' + shVer + ')', message: st.manualReleases.shop.notes || 'Admin မှ အပ်ဒိတ်အသစ် ခွင့်ပြုထုတ်ပြန်ထားပါသည်။ နှိပ်၍ အပ်ဒိတ်သွင်းပါ။' });
    }
    if (st.manualReleases.studio.enabled) {
      pushUserNotification({ targetPlatform: 'studio', type: 'update', severity: 'info', title: 'TIVO STUDIO အပ်ဒိတ်အသစ် (v' + stVer + ')', message: st.manualReleases.studio.notes || 'Admin မှ Studio အပ်ဒိတ်အသစ် ခွင့်ပြုထုတ်ပြန်ထားပါသည်။ နှိပ်၍ အပ်ဒိတ်သွင်းပါ။' });
    }
    if (io) io.emit('v63:update-published', st.manualReleases);
    res.json({ ok: true, releases: st.manualReleases });
  });
  // === V63_UNIFIED_NOTIFS_AND_RELEASES_END ===

  app.get('/api/v52/theme', (req, res) => {
    const st = getState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, activeTheme: detectActiveTheme(st.themeConfig.override), themeConfig: st.themeConfig, catalog: Object.values(SEASONAL_THEMES), permissions: st.adminPermissions });
  });

  app.get('/api/v52/account-ban-status', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), st = getState(), actor = sa || u;
    if (!actor) return res.json({ ok: true, banned: false });
    const id = sa ? sa.studioId : (u.userId || u.id), tb = st.tempBans?.[id] || null;
    const banned = Boolean(actor.banned || (tb && Number(tb.untilMs) > Date.now()));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, accountId: id, banned, temporary: Boolean(tb && Number(tb.untilMs) > Date.now()), bannedUntil: tb?.untilMs ? new Date(tb.untilMs).toISOString() : (actor.bannedUntil || null), reason: actor.banReason || tb?.reason || '' });
  });

  // ---------------- 2. STUDIO <-> TIVO SHOP ACCOUNT LINK ----------------
  app.post('/api/v52/studio/link-shop', (req, res) => {
    const sa = getAuthStudioAccount(req), db = getDb() || {};
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့် အရင်ဝင်ပါ' });
    const identifier = String(req.body?.shopIdentifier || '').trim().toLowerCase();
    const u = (db.users || []).find((x) => (x.userId && x.userId.toLowerCase() === identifier) || (x.email && x.email.toLowerCase() === identifier));
    if (!u) return res.status(404).json({ ok: false, error: `TIVO SHOP အကောင့် (${identifier}) မတွေ့ပါ` });
    if (u.banned) return res.status(403).json({ ok: false, error: 'ဤ TIVO SHOP အကောင့်သည် ပိတ်ထားပါသည်' });
    sa.linkedTivoUserId = u.userId; saveDB();
    res.json({ ok: true, linkedShopAccount: { userId: u.userId, name: u.name, email: u.email, walletBalanceMmk: Number(u.walletBalanceMmk || 0) }, message: `TIVO SHOP (${u.userId}) နှင့် ချိတ်ဆက်ပြီးပါပြီ` });
  });

  // ---------------- 3. YOUTUBE-STYLE VIDEOS, HIGHLIGHTS, HEARTS, VIEWS & FOLLOW/FOLLOW-BACK ----------------
  app.get('/api/v52/videos', (req, res) => {
    const st = getState(), u = getAuthUser(req), sa = getAuthStudioAccount(req);
    const viewerId = u?.userId || sa?.studioId || '';
    const ownerFilter = String(req.query.ownerId || '').trim(), kindFilter = String(req.query.kind || 'all').toLowerCase();
    let list = st.videos || [];
    if (ownerFilter) list = list.filter((v) => v.ownerId === ownerFilter);
    if (kindFilter === 'video' || kindFilter === 'highlight') list = list.filter((v) => v.kind === kindFilter);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      videos: list.slice(0, 60).map((v) => {
        const fArr = st.followGraph[v.ownerId] || [];
        return { ...v, likesCount: (v.likedBy || []).length, likedByMe: Boolean(viewerId && (v.likedBy || []).includes(viewerId)), followersCount: fArr.length, followingByMe: Boolean(viewerId && fArr.some((f) => f.userId === viewerId)), likedBy: undefined };
      }),
    });
  });

  app.post('/api/v52/studio/videos', (req, res) => {
    const sa = getAuthStudioAccount(req), st = getState();
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio အကောင့်ဝင်ပါ' });
    if (!st.adminPermissions.videoUploadsEnabled) return res.status(403).json({ ok: false, error: 'Video တင်ခွင့် ယာယီပိတ်ထားပါသည်' });
    const b = req.body || {}, title = String(b.title || '').trim().slice(0, 100);
    if (title.length < 2) return res.status(400).json({ ok: false, error: 'ဗီဒီယို ခေါင်းစဉ် ထည့်ပါ' });
    let videoUrl = String(b.videoUrl || '').trim(), thumbUrl = String(b.thumbUrl || '').trim();
    if (!videoUrl && b.videoBase64) { try { const sv = saveBase64Asset(b.videoBase64, 'vid', ['mp4', 'webm']); if (sv) videoUrl = sv.url; } catch (e) { return res.status(400).json({ ok: false, error: e.message }); } }
    if (!thumbUrl && b.thumbBase64) { try { const sv = saveBase64Asset(b.thumbBase64, 'vth', ['png', 'jpg', 'jpeg', 'webp']); if (sv) thumbUrl = sv.url; } catch (_) {} }
    if (!videoUrl) return res.status(400).json({ ok: false, error: 'Video ဖိုင် (MP4/WebM) ရွေးချယ်တင်ပေးပါ' });
    const v = { id: `VID-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`, ownerId: sa.studioId, channelName: sa.channelName, channelAvatar: sa.avatar || '/assets/images/studio-logo.png?v=520', channelVerified: Boolean(sa.studioVerified), kind: b.kind === 'highlight' ? 'highlight' : 'video', title, game: String(b.game || 'Gaming').slice(0, 48), videoUrl, thumbUrl: thumbUrl || '/assets/images/studio-og.png?v=520', views: 0, likedBy: [], createdAt: new Date().toISOString() };
    st.videos.unshift(v); st.videos = st.videos.slice(0, 200); saveState();
    res.json({ ok: true, video: { ...v, likesCount: 0, likedByMe: false } });
  });

  app.delete('/api/v52/studio/videos/:id', (req, res) => {
    const sa = getAuthStudioAccount(req), st = getState();
    if (!sa) return res.status(401).json({ ok: false, error: 'Unauthorized' });
    st.videos = st.videos.filter((v) => !(v.id === req.params.id && v.ownerId === sa.studioId));
    saveState(); res.json({ ok: true });
  });

  app.post('/api/v52/videos/:id/view', (req, res) => {
    const st = getState(), v = st.videos.find((x) => x.id === req.params.id);
    if (!v) return res.status(404).json({ ok: false });
    v.views = Number(v.views || 0) + 1; creditCreatorEngagement(v.ownerId, 1, 0); saveState();
    res.json({ ok: true, views: v.views });
  });

  app.post('/api/v52/videos/:id/heart', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), st = getState(), actorId = u?.userId || sa?.studioId || '';
    if (!actorId) return res.status(401).json({ ok: false, error: 'အသဲပေးရန် အကောင့်ဝင်ပါ' });
    const v = st.videos.find((x) => x.id === req.params.id);
    if (!v) return res.status(404).json({ ok: false, error: 'Not found' });
    v.likedBy = Array.isArray(v.likedBy) ? v.likedBy : [];
    const idx = v.likedBy.indexOf(actorId), liked = idx < 0;
    if (liked) { v.likedBy.push(actorId); creditCreatorEngagement(v.ownerId, 0, 1); } else v.likedBy.splice(idx, 1);
    saveState(); res.json({ ok: true, liked, likesCount: v.likedBy.length });
  });

  app.post('/api/v52/channels/:channelId/follow', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), st = getState(), db = getDb() || {};
    if (!u && !sa) return res.status(401).json({ ok: false, error: 'Follow လုပ်ရန် အကောင့်ဝင်ပါ' });
    const chId = String(req.params.channelId || '').trim(), actorId = u ? u.userId : sa.studioId, actorName = u ? u.name : sa.channelName;
    const actorAvatar = u ? (u.avatar || '/assets/images/tivo-logo.png?v=520') : (sa.avatar || '/assets/images/studio-logo.png?v=520');
    st.followGraph[chId] = Array.isArray(st.followGraph[chId]) ? st.followGraph[chId] : [];
    const idx = st.followGraph[chId].findIndex((f) => f.userId === actorId), following = idx < 0;
    if (following) st.followGraph[chId].unshift({ userId: actorId, name: actorName, avatar: actorAvatar, followedAt: new Date().toISOString(), followedBack: false });
    else st.followGraph[chId].splice(idx, 1);
    const targetSa = (db.studioAccounts || []).find((a) => a.studioId === chId);
    if (targetSa) { targetSa.followersCount = st.followGraph[chId].length; saveDB(); }
    saveState(); res.json({ ok: true, following, followersCount: st.followGraph[chId].length });
  });

  app.get('/api/v52/studio/followers', (req, res) => {
    const sa = getAuthStudioAccount(req), st = getState();
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const list = st.followGraph[sa.studioId] || [];
    const followingCount = list.filter((f) => f.followedBack).length;
    const myVids = (st.videos || []).filter((v) => v.ownerId === sa.studioId);
    res.json({ ok: true, followers: list, followersCount: list.length, followingCount, videosCount: myVids.length, totalVideoHearts: myVids.reduce((s, v) => s + (v.likedBy || []).length, 0), totalVideoViews: myVids.reduce((s, v) => s + Number(v.views || 0), 0) });
  });

  app.post('/api/v52/studio/follow-back', (req, res) => {
    const sa = getAuthStudioAccount(req), st = getState();
    if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const uid = String(req.body?.userId || '').trim(), rec = (st.followGraph[sa.studioId] || []).find((f) => f.userId === uid);
    if (!rec) return res.status(404).json({ ok: false, error: 'Follower မတွေ့ပါ' });
    rec.followedBack = !rec.followedBack; saveState();
    res.json({ ok: true, userId: uid, followedBack: rec.followedBack });
  });

  // ---------------- 4. GOOGLE ADS ----------------
  app.get('/api/v52/ads', (req, res) => {
    const st = getState(), platform = req.query.platform === 'studio' ? 'studio' : 'shop', surface = req.query.surface === 'app' ? 'app' : 'web';
    let items = [];
    if (st.adminPermissions.adsEnabled !== false && st.adSettings.enabled !== false) {
      items = st.ads.filter((a) => {
        if (!a || a.active === false) return false;
        const pOk = a.platform === 'both' || a.platform === platform, sOk = a.surface === 'both' || a.surface === surface;
        if (st.adSettings.hideSelfDownloadInNativeApp && surface === 'app') {
          if (platform === 'shop' && String(a.fileUrl).includes('shop-apk')) return false;
          if (platform === 'studio' && String(a.fileUrl).includes('studio-apk')) return false;
        }
        if (platform === 'shop' && String(a.fileUrl).includes('studio-apk')) return false;
        if (platform === 'studio' && String(a.fileUrl).includes('shop-apk')) return false;
        return pOk && sOk;
      });
    }
    res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true, adSettings: st.adSettings, ads: items });
  });
  app.post('/api/v52/ads/:id/track', (req, res) => {
    const ad = getState().ads.find((x) => x.id === req.params.id); if (!ad) return res.status(404).json({ ok: false });
    const ev = req.body?.event === 'click' ? 'clicks' : 'impressions'; ad[ev] = Number(ad[ev] || 0) + 1;
    if ((ad.impressions + ad.clicks) % 3 === 0) saveState(); res.json({ ok: true });
  });

  // ---------------- 5. STRICT BLUE MARK (NAME MATCH + SHARP HEAD+YAW FACE SCAN + STRICT 1x TRIAL LOCK!) ----------------
  app.get('/api/v52/bluemark/status', (req, res) => {
    const u = getAuthUser(req), s = getAuthStudioAccount(req), st = getState(), perm = st.adminPermissions, db = getDb() || {};
    if (!u && !s) {
      return res.json({ ok: true, loggedIn: false, verified: false, freeTrialUsed: false, trialEligible: perm.blueMarkTrialEnabled !== false, hasPending: false, promoBannerEnabled: perm.blueMarkPromoBannerEnabled !== false, config: perm, applications: [] });
    }
    const actorId = s ? s.studioId : (u.userId || u.id);
    const accountName = s ? s.channelName : (u.name || u.displayName || '');
    const accountEmail = String(s ? s.email : (u.email || '')).toLowerCase();
    const accountPhone = s ? (s.phone || '') : (u.phone || '');
    const rec = st.blueMarkRecords[actorId] || null;
    const verified = Boolean(s ? s.studioVerified : (u.verified || u.blueMark || rec?.active));
    const hasPending = st.blueMarkQueue.some((a) => a.actorId === actorId && a.status === 'PENDING');
    // Strict permanent check: once claimed or applied for 1-month trial -> NEVER eligible for free trial again!
    const freeTrialUsed = Boolean(
      rec?.freeTrialUsed ||
      st.blueMarkTrialClaims[actorId] ||
      (accountEmail && st.blueMarkTrialClaims[`email:${accountEmail}`]) ||
      st.blueMarkQueue.some((a) => a.actorId === actorId && a.planType === 'trial_30d')
    );
    const trialEligible = Boolean(perm.blueMarkTrialEnabled !== false && !freeTrialUsed && !verified && !hasPending);
    const expiresAt = rec?.expiresAt || null;
    const daysLeft = expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 86400000)) : 0;
    const trialExpired = Boolean(freeTrialUsed && !verified && !hasPending);
    const banks = [db.paymentMethods, db.banks, db.bankAccounts, db.paymentAccounts, db.settings?.banks].find((x) => Array.isArray(x) && x.length) || [];
    const linkedU = s ? (db.users || []).find((x) => (s.linkedTivoUserId && x.userId === s.linkedTivoUserId) || x.email === s.email) : u;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true, loggedIn: true, actorId, actorType: s ? 'studio' : 'user',
      accountName, accountEmail, accountPhone, walletBalanceMmk: Number(linkedU?.walletBalanceMmk || 0),
      verified, hasPending, freeTrialUsed, trialEligible, trialExpired, expiresAt, daysLeft,
      promoBannerEnabled: perm.blueMarkPromoBannerEnabled !== false, config: perm,
      banks: banks.filter((b) => b && b.active !== false).map((b) => ({ name: b.name || b.bankName || 'Bank', accountName: b.accountName || b.holder || '', accountNumber: b.accountNumber || b.number || b.phone || '' })),
      applications: st.blueMarkQueue.filter((a) => a.actorId === actorId).slice(0, 6),
    });
  });

  app.post('/api/v52/bluemark/apply', (req, res) => {
    const u = getAuthUser(req), s = getAuthStudioAccount(req), db = getDb() || {};
    if (!u && !s) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ပြီးမှ လျှောက်ထားနိုင်ပါသည်' });
    const b = req.body || {}, st = getState(), perm = st.adminPermissions;
    if (b.nrcImage || b.idCardImage || b.passportImage || b.documentBase64) return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင်ပုံ တင်ရန်မလိုပါ' });

    const actorId = s ? s.studioId : (u.userId || u.id), actorType = s ? 'studio' : 'user';
    const registeredName = String(s ? s.channelName : (u.name || u.displayName || '')).trim();
    const accountEmail = String(s ? s.email : (u.email || '')).trim().toLowerCase();
    const rec = st.blueMarkRecords[actorId] || null;
    if (Boolean(s ? s.studioVerified : (u.verified || u.blueMark || rec?.active))) {
      return res.status(409).json({ ok: false, error: 'သင့်အကောင့်သည် Blue Mark Verified ဖြစ်ပြီးသားဖြစ်၍ ထပ်မံလျှောက်ထား၍ မရပါ' });
    }
    if (st.blueMarkQueue.find((a) => a.actorId === actorId && a.status === 'PENDING')) {
      return res.status(409).json({ ok: false, error: 'စိစစ်နေဆဲ လျှောက်လွှာ ရှိနေပြီးဖြစ်၍ ထပ်မံလျှောက်ထား၍ မရပါ' });
    }

    const ip = extractClientIp(req), deviceHash = crypto.createHash('sha256').update(`${b.deviceSeed || req.headers['user-agent'] || ''}|${ip}`).digest('hex').slice(0, 16);
    const freeTrialUsed = Boolean(
      rec?.freeTrialUsed ||
      st.blueMarkTrialClaims[actorId] ||
      (accountEmail && st.blueMarkTrialClaims[`email:${accountEmail}`]) ||
      st.blueMarkTrialClaims[`dev:${deviceHash}`] ||
      st.blueMarkQueue.some((a) => a.actorId === actorId && a.planType === 'trial_30d')
    );

    const fullName = String(b.fullName || '').trim().slice(0, 60);
    const handle = String(b.handle || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 28);
    const age = Math.floor(Number(b.age || 0));
    const gender = String(b.gender || 'Male').slice(0, 24);
    const city = String(b.city || '').trim().slice(0, 60);
    const contactEmail = String(b.contactEmail || accountEmail).trim().toLowerCase();
    const contactPhone = String(b.contactPhone || s?.phone || u?.phone || '').trim().slice(0, 32);

    const nameMatchesAccount = !registeredName || fullName.toLowerCase() === registeredName.toLowerCase();
    if (fullName.length < 2) return res.status(400).json({ ok: false, error: 'အကောင့်အမည် အပြည့်အစုံ ထည့်ပါ' });
    if (perm.blueMarkRequireNameMatch && !nameMatchesAccount) return res.status(400).json({ ok: false, error: `အကောင့်ဖွင့်ထားသောအမည် ("${registeredName}") နှင့် အတိအကျ ကိုက်ညီရပါမည်` });
    if (handle.length < 3) return res.status(400).json({ ok: false, error: 'Handle အနည်းဆုံး ၃ လုံး ထည့်ပါ' });
    const minAge = Number(perm.blueMarkMinAge || 16);
    if (!Number.isFinite(age) || age < minAge || age > 100) return res.status(400).json({ ok: false, error: `အသက် အနည်းဆုံး ${minAge} နှစ် ပြည့်ရပါမည်` });
    if (!city || city.length < 2) return res.status(400).json({ ok: false, error: 'နေထိုင်ရာ မြို့/နိုင်ငံ ထည့်ပါ' });
    if (!contactEmail.includes('@') || contactPhone.replace(/\D/g, '').length < 7) return res.status(400).json({ ok: false, error: 'Email နှင့် ဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်ပါ' });

    // Strict Biometric Proof Validation (Sharpness + Head/Face Detected + Left/Right Yaw Shift!)
    let faceScanUrl = '';
    const sharpScore = Number(b.faceSharpnessScore || 0);
    const yawDelta = Number(b.faceYawDelta || 0);
    const faceVerified = Boolean(b.faceLivenessPassed && b.faceScanBase64 && sharpScore >= 18 && yawDelta >= 3.2);
    if (perm.blueMarkRequireFaceScan && !faceVerified) {
      return res.status(400).json({ ok: false, error: 'မျက်နှာစကန် မပြည့်စုံပါ — ကြည်လင်သောအလင်းရောင်တွင် ခေါင်းနှင့်မျက်နှာအပြည့်ပြ၍ ဘယ်/ညာ တကယ်လှည့်စစ်ဆေးပါ' });
    }
    if (b.faceScanBase64) {
      try { const sv = saveBase64Asset(b.faceScanBase64, 'bm-face', ['png', 'jpg', 'jpeg', 'webp']); if (sv) faceScanUrl = sv.url; }
      catch (e) { return res.status(400).json({ ok: false, error: 'Face Scan Error: ' + e.message }); }
    }

    const securityPin = String(b.securityPin || '').trim();
    if (perm.blueMarkRequireSecurityPin && !/^\d{6}$/.test(securityPin)) return res.status(400).json({ ok: false, error: 'ဂဏန်း ၆ လုံး Security PIN သတ်မှတ်ပါ' });
    if (!b.pledgeAccepted) return res.status(400).json({ ok: false, error: 'စည်းကမ်းချက်ကို သဘောတူရန် အမှန်ခြစ်ပါ' });

    let planType = String(b.planType || (freeTrialUsed ? 'paid_wallet' : 'trial_30d'));
    if (planType === 'trial_30d') {
      if (!perm.blueMarkTrialEnabled) return res.status(403).json({ ok: false, error: '၁ လ အခမဲ့ အစမ်းသုံး ပိတ်ထားပါသည်' });
      if (freeTrialUsed) return res.status(400).json({ ok: false, error: '၁ လ အခမဲ့ အစမ်းသုံးကို တစ်ကြိမ်သုံးပြီးဖြစ်၍ ထပ်လျှောက်၍ မရပါ — ငွေပေးချေ၍ သက်တမ်းတိုးပါ' });
      // Lock one-time trial permanently across accountId, email & deviceHash!
      const tsNow = new Date().toISOString();
      st.blueMarkTrialClaims[actorId] = { claimedAt: tsNow };
      if (accountEmail) st.blueMarkTrialClaims[`email:${accountEmail}`] = { claimedAt: tsNow, actorId };
      st.blueMarkTrialClaims[`dev:${deviceHash}`] = { claimedAt: tsNow, actorId };
    }

    let paidAmountMmk = 0, bankName = '', txId = '', slipUrl = '';
    const price = Number(perm.blueMarkPaidPriceMmk || 15000);
    if (planType === 'paid_wallet') {
      const payer = u || (s?.linkedTivoUserId ? (db.users || []).find((x) => x.userId === s.linkedTivoUserId) : (db.users || []).find((x) => x.email === s?.email));
      if (!payer || Number(payer.walletBalanceMmk || 0) < price) return res.status(400).json({ ok: false, error: `TIVO SHOP Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${price.toLocaleString()} MMK)` });
      payer.walletBalanceMmk -= price;
      payer.walletHistory = Array.isArray(payer.walletHistory) ? payer.walletHistory : [];
      payer.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: price, balanceAfter: payer.walletBalanceMmk, note: `Blue Mark Renewal (@${handle})`, createdAt: new Date().toISOString() });
      saveDB(); paidAmountMmk = price;
    } else if (planType === 'paid_bank') {
      paidAmountMmk = price; bankName = String(b.bankName || 'KBZPay').slice(0, 48); txId = String(b.txId || '').trim().slice(0, 80);
      if (txId.length < 4) return res.status(400).json({ ok: false, error: 'ဘဏ်ငွေလွှဲ Transaction ID ထည့်ပေးပါ' });
      if (b.slipBase64) { try { const sv = saveBase64Asset(b.slipBase64, 'bm-slip', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; } catch (e) { return res.status(400).json({ ok: false, error: e.message }); } }
    }

    const pinHash = securityPin ? crypto.createHash('sha256').update(securityPin).digest('hex') : '';
    const entry = {
      id: `BM-${Date.now()}`, actorId, actorType, channelName: fullName, registeredName, nameMatchesAccount,
      handle, age, gender, city, contactEmail, contactPhone,
      faceScanUrl, faceLivenessPassed: faceVerified, faceSharpnessScore: Math.round(sharpScore), faceYawDelta: Number(yawDelta.toFixed(1)),
      pinHash, securityPinSet: Boolean(pinHash), planType,
      durationDays: planType === 'trial_30d' ? Number(perm.blueMarkTrialDays || 30) : Number(perm.blueMarkPaidDays || 30),
      paidAmountMmk, bankName, txId, slipUrl, deviceHash, ip,
      riskScore: (nameMatchesAccount ? 0 : 30) + (faceVerified ? 0 : 40), riskLevel: faceVerified && nameMatchesAccount ? 'LOW' : 'MEDIUM',
      status: 'PENDING', createdAt: new Date().toISOString(),
    };
    if (planType === 'trial_30d' && perm.blueMarkAutoApproveTrial === true) {
      entry.status = 'APPROVED_TRIAL_30D'; entry.reviewedAt = new Date().toISOString();
      activateBlueMark(db, saveDB, st, { actorId, actorType, days: entry.durationDays, plan: 'trial_30d', faceScanUrl, age, gender, city, pinHash });
    }
    st.blueMarkQueue.unshift(entry); st.blueMarkQueue = st.blueMarkQueue.slice(0, 250); saveState();
    pushAdminAlert(io, { type: 'bluemark', severity: 'info', title: `Blue Mark (${planType === 'trial_30d' ? '1-Month Free' : 'Paid'})`, detail: `${fullName} • Sharp:${Math.round(sharpScore)} • Yaw:${yawDelta.toFixed(1)}`, refId: entry.id });
    res.json({ ok: true, application: entry, message: entry.status === 'APPROVED_TRIAL_30D' ? 'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံး ချက်ချင်းဖွင့်ပေးပြီးပါပြီ!' : 'Blue Mark လျှောက်လွှာကို Admin ထံ ပေးပို့ပြီးပါပြီ။' });
  });

  // ---------------- 6. LIVE GIFTS + CREATOR FINANCE (2-STAGE EXCHANGE -> BANK WITHDRAW) ----------------
  app.get('/api/v52/gifts/catalog', (req, res) => {
    const st = getState(), db = getDb() || {}, perm = st.adminPermissions;
    const roomId = String(req.query.roomId || '').trim(), rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const ownerId = rm?.ownerUserId || String(req.query.ownerId || '').trim(), cCfg = ownerId ? (st.creatorGiftConfigs[ownerId] || null) : null;
    const gameGiftsEnabled = Boolean(perm.diamondUcGiftsEnabled !== false && cCfg && cCfg.acceptGameGifts && cCfg.gameId && cCfg.gameId.length >= 3);
    const banks = [db.paymentMethods, db.banks, db.bankAccounts, db.paymentAccounts, db.settings?.banks].find((x) => Array.isArray(x) && x.length) || [];
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true, gifts: st.giftCatalog.filter((g) => g.active !== false), gameGiftsEnabled,
      creatorGameTarget: gameGiftsEnabled ? { game: cCfg.game, gameId: cCfg.gameId, serverId: cCfg.serverId || '' } : null,
      gameGifts: gameGiftsEnabled ? st.gameGiftCatalog.filter((g) => g.active !== false && (!cCfg.game || cCfg.game === 'ALL' || g.game.toLowerCase() === cCfg.game.toLowerCase())) : [],
      aiVoiceConfig: { ...st.aiVoiceConfig, enabled: Boolean(perm.aiVoiceEnabled !== false && st.aiVoiceConfig.enabled !== false) },
      banks: banks.filter((b) => b && b.active !== false).map((b) => ({ name: b.name || b.bankName || 'Bank', accountName: b.accountName || '', accountNumber: b.accountNumber || b.number || '' })),
    });
  });

  app.post('/api/v52/live/gift', (req, res) => {
    const user = getAuthUser(req); if (!user) return res.status(401).json({ ok: false, error: 'လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ' });
    const st = getState(), db = getDb() || {}, b = req.body || {}, perm = st.adminPermissions;
    const roomId = String(b.roomId || '').trim(), rm = (db.liveRooms || []).find((r) => r.id === roomId) || { id: roomId || 'general', title: 'TIVO Live', channelName: 'Creator', ownerUserId: '' };
    if (rm.ownerUserId && (st.creatorBlockedViewers[rm.ownerUserId] || []).some((x) => x.userId === user.userId)) return res.status(403).json({ ok: false, error: 'ဤ Streamer မှ သင့်အား Block ထားပါသည်' });
    const isGameGift = b.giftKind === 'game';
    let item = null, gameTarget = null;
    if (isGameGift) {
      const cCfg = rm.ownerUserId ? st.creatorGiftConfigs[rm.ownerUserId] : null;
      if (!perm.diamondUcGiftsEnabled || !cCfg || !cCfg.acceptGameGifts || !cCfg.gameId) return res.status(400).json({ ok: false, error: 'ဤ Streamer သည် စိန်/UC လက်ဆောင် မဖွင့်ထားပါ' });
      item = st.gameGiftCatalog.find((g) => g.id === String(b.giftId || '') && g.active !== false);
      if (!item) return res.status(404).json({ ok: false, error: 'Package မတွေ့ပါ' });
      gameTarget = { game: cCfg.game, gameId: cCfg.gameId, serverId: cCfg.serverId || '' };
    } else {
      item = st.giftCatalog.find((g) => g.id === String(b.giftId || 'heart_free') && g.active !== false);
      if (!item) return res.status(404).json({ ok: false, error: 'Gift not found' });
    }
    const cost = Number(item.priceMmk || 0), durationSec = Math.max(3, Math.min(30, Number(item.durationSec || 6)));
    const message = String(b.message || '').trim().slice(0, 140), paymentMethod = b.paymentMethod === 'bank' ? 'bank' : 'wallet';
    const giftName = isGameGift ? `${item.game} ${item.title}` : item.name;

    if (cost === 0 || paymentMethod === 'wallet') {
      if (cost > 0) {
        const bal = Number(user.walletBalanceMmk || 0);
        if (bal < cost) return res.status(400).json({ ok: false, error: `TIVO Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${bal.toLocaleString()} MMK)` });
        user.walletBalanceMmk = bal - cost;
        user.walletHistory = Array.isArray(user.walletHistory) ? user.walletHistory : [];
        user.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk: cost, balanceAfter: user.walletBalanceMmk, note: `Live Gift: ${giftName}`, createdAt: new Date().toISOString() });
        saveDB();
        if (!isGameGift && rm.ownerUserId) { const cb = getCreatorBal(rm.ownerUserId); cb.availableMmk += cost; cb.giftEarnedMmk += cost; cb.totalEarnedMmk += cost; }
      }
      const ev = { id: `GFT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`, roomId: rm.id, ownerUserId: rm.ownerUserId, senderId: user.userId, senderName: user.name || 'Viewer', senderAvatar: user.avatar || '/assets/images/tivo-logo.png?v=520', giftKind: isGameGift ? 'game' : 'sticker', giftId: item.id, giftName, amountMmk: cost, durationSec, color: item.color || '#FACC15', paymentMethod: cost === 0 ? 'free' : 'wallet', gameTarget, message, createdAt: new Date().toISOString() };
      st.giftLedger.unshift(ev); st.giftLedger = st.giftLedger.slice(0, 400); saveState();
      io.to(`room:${rm.id}`).emit('live:room-gift', ev); io.emit(`studio:room-gift:${rm.ownerUserId}`, ev);
      return res.json({ ok: true, mode: 'instant', gift: ev, walletBalanceMmk: Number(user.walletBalanceMmk || 0) });
    }
    const txId = String(b.txId || '').trim().slice(0, 80);
    if (txId.length < 4) return res.status(400).json({ ok: false, error: 'Transaction ID ထည့်ပါ' });
    let slipUrl = '';
    if (b.slipBase64) { try { const sv = saveBase64Asset(b.slipBase64, 'gslip', ['png', 'jpg', 'jpeg', 'webp']); if (sv) slipUrl = sv.url; } catch (e) { return res.status(400).json({ ok: false, error: e.message }); } }
    const order = { id: `GORD-${Date.now()}`, status: 'PENDING', roomId: rm.id, ownerUserId: rm.ownerUserId, senderId: user.userId, senderName: user.name || 'Viewer', senderAvatar: user.avatar || '/assets/images/tivo-logo.png?v=520', giftKind: isGameGift ? 'game' : 'sticker', giftId: item.id, giftName, amountMmk: cost, durationSec, color: item.color || '#FACC15', gameTarget, message, bankName: String(b.bankName || 'KBZPay').slice(0, 48), txId, slipUrl, createdAt: new Date().toISOString() };
    st.giftOrders.unshift(order); saveState();
    pushAdminAlert(io, { type: 'gift_slip', severity: 'warn', title: `Live Gift ဘဏ်စလစ် (${cost.toLocaleString()} MMK)`, detail: `${user.name} → ${giftName} • TX: ${txId}`, refId: order.id });
    res.json({ ok: true, mode: 'pending_bank', order, message: 'ဘဏ်စလစ် တင်သွင်းပြီးပါပြီ' });
  });

  app.get('/api/v52/studio/finance', (req, res) => {
    const sa = getAuthStudioAccount(req); if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), db = getDb() || {};
    const linkedU = (db.users || []).find((u) => (sa.linkedTivoUserId && u.userId === sa.linkedTivoUserId) || u.email === sa.email);
    const bal = getCreatorBal(sa.studioId);
    const myVids = (st.videos || []).filter((v) => v.ownerId === sa.studioId);
    const followers = st.followGraph[sa.studioId] || [];
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      giftConfig: st.creatorGiftConfigs[sa.studioId] || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' },
      giftBalance: bal,
      followersCount: followers.length,
      followingCount: followers.filter((f) => f.followedBack).length,
      videosCount: myVids.length,
      totalVideoHearts: myVids.reduce((s, v) => s + (v.likedBy || []).length, 0),
      totalVideoViews: myVids.reduce((s, v) => s + Number(v.views || 0), 0),
      linkedShopAccount: linkedU ? { userId: linkedU.userId, name: linkedU.name, email: linkedU.email, walletBalanceMmk: Number(linkedU.walletBalanceMmk || 0) } : null,
      permissions: st.adminPermissions,
      exchanges: st.giftExchanges.filter((e) => e.studioId === sa.studioId).slice(0, 20),
      withdrawals: st.shopWithdrawals.filter((w) => w.studioId === sa.studioId || (linkedU && w.userId === linkedU.userId)).slice(0, 20),
      blockedViewers: st.creatorBlockedViewers[sa.studioId] || [],
    });
  });

  app.post('/api/v52/studio/gift-config', (req, res) => {
    const sa = getAuthStudioAccount(req); if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), b = req.body || {}, gameId = String(b.gameId || '').trim().slice(0, 64);
    st.creatorGiftConfigs[sa.studioId] = { acceptGameGifts: Boolean(b.acceptGameGifts && gameId.length >= 3), game: String(b.game || 'MLBB').slice(0, 32), gameId, serverId: String(b.serverId || '').slice(0, 32), updatedAt: new Date().toISOString() };
    saveState(); res.json({ ok: true });
  });

  app.post('/api/v52/studio/exchange-to-shop', (req, res) => {
    const sa = getAuthStudioAccount(req); if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), db = getDb() || {}, perm = st.adminPermissions, b = req.body || {};
    if (!perm.giftExchangeEnabled) return res.status(403).json({ ok: false, error: 'လဲလှယ်မှုစနစ် ပိတ်ထားပါသည်' });
    const bal = getCreatorBal(sa.studioId), grossMmk = Math.floor(Number(b.amountMmk || 0));
    if (grossMmk < Number(perm.giftExchangeMinMmk || 1000)) return res.status(400).json({ ok: false, error: `အနည်းဆုံး ${Number(perm.giftExchangeMinMmk).toLocaleString()} MMK မှ လဲလှယ်နိုင်သည်` });
    if (grossMmk > bal.availableMmk) return res.status(400).json({ ok: false, error: `လက်ကျန်ငွေ မလုံလောက်ပါ (${bal.availableMmk.toLocaleString()} MMK)` });
    const targetShopId = String(b.shopUserId || sa.linkedTivoUserId || '').trim();
    const hostU = (db.users || []).find((u) => (targetShopId && u.userId === targetShopId) || u.email === sa.email);
    if (!hostU) return res.status(404).json({ ok: false, error: 'ချိတ်ဆက်ထားသော TIVO SHOP အကောင့် မတွေ့ပါ' });
    const ratePct = Math.max(10, Math.min(100, Number(perm.giftExchangeRatePercent ?? 90))), netToShopMmk = Math.floor((grossMmk * ratePct) / 100);
    bal.availableMmk -= grossMmk;
    const ex = { id: `GEX-${Date.now()}`, studioId: sa.studioId, channelName: sa.channelName, shopUserId: hostU.userId, shopUserName: hostU.name, grossMmk, ratePct, netToShopMmk, status: perm.giftExchangeAutoApprove ? 'COMPLETED' : 'PENDING', createdAt: new Date().toISOString() };
    if (ex.status === 'COMPLETED') {
      bal.exchangedToShopMmk = Number(bal.exchangedToShopMmk || 0) + netToShopMmk;
      hostU.walletBalanceMmk = Number(hostU.walletBalanceMmk || 0) + netToShopMmk;
      hostU.walletHistory = Array.isArray(hostU.walletHistory) ? hostU.walletHistory : [];
      hostU.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk: netToShopMmk, balanceAfter: hostU.walletBalanceMmk, note: `Creator Earnings → SHOP Wallet (${sa.studioId})`, createdAt: new Date().toISOString() });
      saveDB();
    }
    st.giftExchanges.unshift(ex); saveState();
    pushAdminAlert(io, { type: 'gift_exchange', severity: 'info', title: `Studio ဝင်ငွေ → SHOP Wallet (${netToShopMmk.toLocaleString()} MMK)`, detail: `${sa.channelName} → ${hostU.userId} (${ex.status})`, refId: ex.id });
    res.json({ ok: true, exchange: ex, message: ex.status === 'COMPLETED' ? `${netToShopMmk.toLocaleString()} MMK ကို TIVO SHOP Wallet ထဲ ပြောင်းလွှဲပြီးပါပြီ` : 'Admin စိစစ်အတည်ပြုရန် ပေးပို့ပြီးပါပြီ' });
  });

  app.get('/api/v52/wallet/withdrawals', (req, res) => {
    const u = getAuthUser(req); if (!u) return res.status(401).json({ ok: false, error: 'Login required' });
    const st = getState(); res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, walletBalanceMmk: Number(u.walletBalanceMmk || 0), permissions: st.adminPermissions, withdrawals: st.shopWithdrawals.filter((w) => w.userId === u.userId).slice(0, 25) });
  });

  app.post('/api/v52/wallet/withdraw', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), db = getDb() || {}, st = getState(), perm = st.adminPermissions, b = req.body || {};
    const targetUser = u || (sa ? (db.users || []).find((x) => (sa.linkedTivoUserId && x.userId === sa.linkedTivoUserId) || x.email === sa.email) : null);
    if (!targetUser) return res.status(401).json({ ok: false, error: 'ငွေထုတ်ယူရန် TIVO SHOP အကောင့် ချိတ်ဆက်ဝင်ရောက်ပါ' });
    if (!perm.shopBankWithdrawEnabled) return res.status(403).json({ ok: false, error: 'ဘဏ်ငွေထုတ်စနစ် ပိတ်ထားပါသည်' });
    const amountMmk = Math.floor(Number(b.amountMmk || 0)), minW = Number(perm.withdrawMinMmk || 10000), maxDay = Number(perm.withdrawMaxDailyMmk || 500000);
    if (amountMmk < minW) return res.status(400).json({ ok: false, error: `အနည်းဆုံး ${minW.toLocaleString()} MMK ရှိရပါမည်` });
    const bal = Number(targetUser.walletBalanceMmk || 0);
    if (amountMmk > bal) return res.status(400).json({ ok: false, error: `Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (${bal.toLocaleString()} MMK)` });
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTot = st.shopWithdrawals.filter((w) => w.userId === targetUser.userId && w.status !== 'REJECTED' && String(w.createdAt).startsWith(todayStr)).reduce((s, w) => s + Number(w.amountMmk || 0), 0);
    if (todayTot + amountMmk > maxDay) return res.status(400).json({ ok: false, error: `တစ်နေ့ အများဆုံး ${maxDay.toLocaleString()} MMK ကျော်လွန်နေပါသည်` });
    const bankName = String(b.bankName || 'KBZPay').slice(0, 48), accountName = String(b.accountName || '').trim().slice(0, 64), accountNumber = String(b.accountNumber || '').trim().slice(0, 48);
    if (!accountName || accountNumber.length < 5) return res.status(400).json({ ok: false, error: 'ဘဏ်အကောင့်အမည်နှင့် နံပါတ် အပြည့်အစုံ ထည့်ပါ' });
    const feePct = Number(perm.withdrawFeePercent ?? 5), feeMmk = Math.round((amountMmk * feePct) / 100), netMmk = Math.max(0, amountMmk - feeMmk);
    targetUser.walletBalanceMmk = bal - amountMmk;
    targetUser.walletHistory = Array.isArray(targetUser.walletHistory) ? targetUser.walletHistory : [];
    targetUser.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'DEBIT', amountMmk, balanceAfter: targetUser.walletBalanceMmk, note: `Bank Withdraw (${bankName} ${accountNumber})`, createdAt: new Date().toISOString() });
    saveDB();
    const wd = { id: `WDR-${Date.now()}`, userId: targetUser.userId, userName: targetUser.name, studioId: sa?.studioId || '', amountMmk, feePct, feeMmk, netMmk, bankName, accountName, accountNumber, status: 'PENDING', createdAt: new Date().toISOString() };
    st.shopWithdrawals.unshift(wd); saveState();
    pushAdminAlert(io, { type: 'bank_withdraw', severity: 'warn', title: `ဘဏ်ငွေထုတ် (${netMmk.toLocaleString()} MMK)`, detail: `${targetUser.name} • ${bankName} ${accountNumber}`, refId: wd.id });
    res.json({ ok: true, withdrawal: wd, message: `${bankName} သို့ ငွေထုတ်လွှာ (${netMmk.toLocaleString()} MMK) တင်သွင်းပြီးပါပြီ` });
  });

  // ---------------- 7. BLOCK VIEWER, REPORTS & APPEALS ----------------
  app.post('/api/v52/studio/block-viewer', (req, res) => {
    const sa = getAuthStudioAccount(req); if (!sa) return res.status(401).json({ ok: false, error: 'Studio login required' });
    const st = getState(), b = req.body || {}, uid = String(b.userId || '').trim(); if (!uid) return res.status(400).json({ ok: false, error: 'User ID required' });
    st.creatorBlockedViewers[sa.studioId] = Array.isArray(st.creatorBlockedViewers[sa.studioId]) ? st.creatorBlockedViewers[sa.studioId] : [];
    if (b.unblock) st.creatorBlockedViewers[sa.studioId] = st.creatorBlockedViewers[sa.studioId].filter((x) => x.userId !== uid);
    else if (!st.creatorBlockedViewers[sa.studioId].some((x) => x.userId === uid)) {
      st.creatorBlockedViewers[sa.studioId].unshift({ userId: uid, userName: String(b.userName || uid).slice(0, 48), blockedAt: new Date().toISOString() });
      io.emit('live:viewer-kicked', { roomId: b.roomId || '', ownerUserId: sa.studioId, targetUserId: uid, reason: 'Streamer မှ Block လိုက်ပါသည်' });
    }
    saveState(); res.json({ ok: true, blockedViewers: st.creatorBlockedViewers[sa.studioId] });
  });

  app.post('/api/v52/reports', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), b = req.body || {}, db = getDb() || {}, st = getState();
    if (st.adminPermissions.reportsEnabled === false) return res.status(403).json({ ok: false, error: 'တိုင်ကြားမှုစနစ်ကို Admin မှ ယာယီပိတ်ထားပါသည်' });
    const roomId = String(b.roomId || '').trim(), rm = (db.liveRooms || []).find((r) => r.id === roomId);
    const rep = { id: `REP-${Date.now()}`, reporterId: sa?.studioId || u?.userId || 'guest', reporterName: sa?.channelName || u?.name || 'Guest', targetId: String(b.targetId || rm?.ownerUserId || ''), targetName: String(b.targetName || rm?.channelName || b.roomTitle || 'Unknown'), roomId, roomTitle: String(b.roomTitle || rm?.title || ''), category: String(b.category || 'Violation').slice(0, 60), customText: String(b.customText || '').slice(0, 320), status: 'OPEN', adminAction: '', createdAt: new Date().toISOString() };
    st.reports.unshift(rep); saveState();
    pushAdminAlert(io, { type: 'report', severity: 'danger', title: `တိုင်ကြားမှု (${rep.category})`, detail: `တိုင်သူ: ${rep.reporterName} → တိုင်ခံရသူ: ${rep.targetName}`, refId: rep.id });
    res.json({ ok: true, report: rep });
  });

  app.post('/api/v52/appeals', (req, res) => {
    const u = getAuthUser(req), sa = getAuthStudioAccount(req), b = req.body || {}, db = getDb() || {}, st = getState();
    if (st.adminPermissions.appealsEnabled === false) return res.status(403).json({ ok: false, error: 'အယူခံတင်ခွင့်ကို Admin မှ ယာယီပိတ်ထားပါသည်' });
    const accountId = String(b.accountId || sa?.studioId || u?.userId || '').trim().slice(0, 48), message = String(b.message || '').trim().slice(0, 400);
    if (!accountId || message.length < 6) return res.status(400).json({ ok: false, error: 'အကောင့် ID နှင့် အယူခံစာ အပြည့်အစုံ ရေးပါ' });
    const acc = accountId.startsWith('ST-') ? (db.studioAccounts || []).find((a) => a.studioId === accountId) : (db.users || []).find((x) => x.userId === accountId || x.email === accountId);
    const isBanned = Boolean(acc?.banned || (st.tempBans?.[acc?.studioId || acc?.userId || accountId]?.untilMs > Date.now()));
    if (acc && !isBanned) return res.status(400).json({ ok: false, error: 'ဤအကောင့်သည် ပိတ်ခံထားရခြင်း မရှိပါ' });
    const ap = { id: `APL-${Date.now()}`, accountId: acc?.studioId || acc?.userId || accountId, accountType: accountId.startsWith('ST-') ? 'studio' : 'user', name: acc?.channelName || acc?.name || accountId, contact: String(b.contact || '').slice(0, 80), message, status: 'PENDING', createdAt: new Date().toISOString() };
    st.appeals.unshift(ap); saveState();
    pushAdminAlert(io, { type: 'appeal', severity: 'warn', title: `အကောင့်ပိတ် အယူခံ (${ap.accountId})`, detail: message.slice(0, 120), refId: ap.id });
    res.json({ ok: true, message: 'အယူခံစာ ပေးပို့ပြီးပါပြီ' });
  });

  // ---------------- 8. FULL ADMIN MASTER ENDPOINTS ----------------
  app.get('/api/v52/admin/state', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {};
    sweepExpirations(db, saveDB);
    const { unifiedSlips, suspiciousSlips } = buildUnifiedSlipsLedger(db, st);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true, state: st, activeTheme: detectActiveTheme(st.themeConfig.override), themeCatalog: Object.values(SEASONAL_THEMES),
      unifiedSlips, suspiciousSlips,
      counts: {
        unreadAlerts: (st.adminAlerts || []).filter((a) => !a.read).length,
        pendingBlueMarks: (st.blueMarkQueue || []).filter((b) => b.status === 'PENDING').length,
        pendingExchanges: (st.giftExchanges || []).filter((e) => e.status === 'PENDING').length,
        pendingWithdrawals: (st.shopWithdrawals || []).filter((w) => w.status === 'PENDING').length,
        pendingGiftSlips: (st.giftOrders || []).filter((g) => g.status === 'PENDING').length,
        openReports: (st.reports || []).filter((r) => r.status === 'OPEN').length,
        pendingAppeals: (st.appeals || []).filter((a) => a.status === 'PENDING').length,
      },
    });
  });

  app.post('/api/v52/admin/permissions', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    st.adminPermissions = {
      ...st.adminPermissions,
      liveStreamingEnabled: b.liveStreamingEnabled !== false,
      requireLinkedShopForLive: b.requireLinkedShopForLive !== false,
      videoUploadsEnabled: b.videoUploadsEnabled !== false,
      creatorRewardEnabled: b.creatorRewardEnabled !== false,
      blueMarkTrialEnabled: b.blueMarkTrialEnabled !== false,
      blueMarkPromoBannerEnabled: b.blueMarkPromoBannerEnabled !== false,
      blueMarkPaidRenewalEnabled: b.blueMarkPaidRenewalEnabled !== false,
      blueMarkRequireNameMatch: b.blueMarkRequireNameMatch !== false,
      blueMarkRequireFaceScan: b.blueMarkRequireFaceScan !== false,
      blueMarkRequireSecurityPin: b.blueMarkRequireSecurityPin !== false,
      blueMarkAutoApproveTrial: Boolean(b.blueMarkAutoApproveTrial),
      giftExchangeEnabled: b.giftExchangeEnabled !== false,
      giftExchangeAutoApprove: Boolean(b.giftExchangeAutoApprove),
      shopBankWithdrawEnabled: b.shopBankWithdrawEnabled !== false,
      diamondUcGiftsEnabled: b.diamondUcGiftsEnabled !== false,
      aiVoiceEnabled: b.aiVoiceEnabled !== false,
      adsEnabled: b.adsEnabled !== false,
      reportsEnabled: b.reportsEnabled !== false,
      appealsEnabled: b.appealsEnabled !== false,
      blueMarkMinAge: Math.max(13, Math.min(30, Number(b.blueMarkMinAge ?? 16))),
      blueMarkTrialDays: Math.max(1, Math.min(365, Number(b.blueMarkTrialDays ?? 30))),
      blueMarkPaidDays: Math.max(1, Math.min(365, Number(b.blueMarkPaidDays ?? 30))),
      blueMarkPaidPriceMmk: Math.max(0, Number(b.blueMarkPaidPriceMmk ?? 15000)),
      rewardMmkPer1kViews: Math.max(0, Number(b.rewardMmkPer1kViews ?? 1500)),
      rewardMmkPer100Likes: Math.max(0, Number(b.rewardMmkPer100Likes ?? 500)),
      giftExchangeRatePercent: Math.max(10, Math.min(100, Number(b.giftExchangeRatePercent ?? 90))),
      giftExchangeMinMmk: Math.max(100, Number(b.giftExchangeMinMmk ?? 1000)),
      withdrawMinMmk: Math.max(1000, Number(b.withdrawMinMmk ?? 10000)),
      withdrawMaxDailyMmk: Math.max(10000, Number(b.withdrawMaxDailyMmk ?? 500000)),
      withdrawFeePercent: Math.max(0, Math.min(40, Number(b.withdrawFeePercent ?? 5))),
    };
    saveState();
    res.json({ ok: true, adminPermissions: st.adminPermissions });
  });

  app.post('/api/v52/admin/alerts/read-all', requireAdmin, (req, res) => { getState().adminAlerts.forEach((a) => { a.read = true; }); saveState(); res.json({ ok: true }); });
  app.post('/api/v52/admin/theme', requireAdmin, (req, res) => { const st = getState(), b = req.body || {}; st.themeConfig = { override: String(b.override || 'auto'), enableSeasonalButtons: b.enableSeasonalButtons !== false }; saveState(); const activeTheme = detectActiveTheme(st.themeConfig.override); io.emit('v52:theme-updated', activeTheme); res.json({ ok: true, activeTheme }); });
  app.post('/api/v52/admin/upload', requireAdmin, (req, res) => { try { const sv = saveBase64Asset(req.body?.dataUrl, req.body?.prefix || 'ad'); if (!sv) return res.status(400).json({ ok: false, error: 'Invalid file' }); res.json({ ok: true, ...sv }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } });
  app.post('/api/v52/admin/ads/settings', requireAdmin, (req, res) => { const st = getState(), b = req.body || {}; st.adSettings = { enabled: b.enabled !== false, dailyLimit: Math.max(1, Math.min(20, Number(b.dailyLimit || 2))), autoShowInstallCardOnEnd: b.autoShowInstallCardOnEnd !== false, strictPlatformIsolation: true, hideSelfDownloadInNativeApp: true }; st.adminPermissions.adsEnabled = st.adSettings.enabled; saveState(); res.json({ ok: true }); });
  app.post('/api/v52/admin/ads', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {}, title = String(b.title || '').trim(); if (!title) return res.status(400).json({ ok: false, error: 'ကြော်ငြာခေါင်းစဉ် ထည့်ပါ' });
    const id = b.id || `ad-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`, ex = st.ads.find((x) => x.id === id);
    const obj = { id, platform: ['shop', 'studio', 'both'].includes(b.platform) ? b.platform : 'shop', surface: ['web', 'app', 'both'].includes(b.surface) ? b.surface : 'web', placement: 'interstitial', active: b.active !== false, title: title.slice(0, 80), subtitle: String(b.subtitle || '').slice(0, 140), promoHeadline: String(b.promoHeadline || '').slice(0, 180), mediaType: b.mediaType === 'video' ? 'video' : 'image', mediaUrl: String(b.mediaUrl || '/assets/images/og-banner.png?v=520').trim(), appIconUrl: String(b.appIconUrl || (b.platform === 'studio' ? '/assets/images/studio-logo.png?v=520' : '/assets/images/tivo-logo.png?v=520')).trim(), appRating: String(b.appRating || '4.9').slice(0, 8), appCategory: String(b.appCategory || 'App').slice(0, 32), appDeveloper: String(b.appDeveloper || 'TIVO Official').slice(0, 48), appSize: String(b.appSize || '15 MB').slice(0, 16), skipSeconds: Math.max(1, Math.min(600, Number(b.skipSeconds ?? 5))), ctaLabel: String(b.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ရန်').slice(0, 40), ctaUrl: String(b.ctaUrl || '').trim(), fileLabel: String(b.fileLabel || 'သွင်းရန်').slice(0, 40), fileUrl: String(b.fileUrl || '').trim(), fileName: String(b.fileName || '').slice(0, 80), impressions: ex ? Number(ex.impressions || 0) : 0, clicks: ex ? Number(ex.clicks || 0) : 0, createdAt: ex ? ex.createdAt : new Date().toISOString() };
    if (ex) Object.assign(ex, obj); else st.ads.unshift(obj); saveState(); res.json({ ok: true });
  });
  app.delete('/api/v52/admin/ads/:id', requireAdmin, (req, res) => { const st = getState(); st.ads = st.ads.filter((x) => x.id !== req.params.id); saveState(); res.json({ ok: true }); });
  app.post('/api/v52/admin/geo', requireAdmin, (req, res) => { const st = getState(), b = req.body || {}; const split = (v, up = false) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\n]+/)).map((x) => (up ? String(x).trim().toUpperCase() : String(x).trim())).filter(Boolean))]; st.geoRules = { enabled: Boolean(b.enabled), mode: b.mode === 'whitelist' ? 'whitelist' : 'blacklist', countries: split(b.countries, true), regions: split(b.regions, false), blockedIps: split(b.blockedIps, false), allowlistIps: split(b.allowlistIps, false), blockMessageMy: String(b.blockMessageMy || st.geoRules.blockMessageMy).slice(0, 240), blockMessageEn: String(b.blockMessageEn || st.geoRules.blockMessageEn).slice(0, 240) }; saveState(); res.json({ ok: true }); });
  app.get('/api/v52/admin/geo/test', requireAdmin, async (req, res) => { const st = getState(), liveGeo = await resolveGeo(req); const probe = { ip: String(req.query.ip || liveGeo.ip || '').trim(), country: String(req.query.country || liveGeo.country || '').trim().toUpperCase(), region: String(req.query.region || liveGeo.region || '').trim() }; res.json({ ok: true, probe, liveGeo, verdict: evaluateGeoRules(probe, st.geoRules) }); });

  app.post('/api/v52/admin/bluemark/direct', requireAdmin, (req, res) => {
    const db = getDb() || {}, st = getState(), b = req.body || {}, targetId = String(b.targetId || '').trim(), grant = b.grant !== false, days = Math.max(1, Number(b.days || 30));
    const isStudio = targetId.startsWith('ST-'), acc = isStudio ? (db.studioAccounts || []).find((a) => a.studioId === targetId) : (db.users || []).find((x) => x.userId === targetId || x.email === targetId);
    if (!acc) return res.status(404).json({ ok: false, error: `အကောင့် (${targetId}) မတွေ့ပါ` });
    const id = isStudio ? acc.studioId : acc.userId;
    if (grant) activateBlueMark(db, saveDB, st, { actorId: id, actorType: isStudio ? 'studio' : 'user', days, plan: 'admin_free_grant' });
    else { if (isStudio) acc.studioVerified = false; else { acc.verified = false; acc.blueMark = false; } if (st.blueMarkRecords[id]) st.blueMarkRecords[id].active = false; saveDB(); saveState(); }
    res.json({ ok: true });
  });
  app.post('/api/v52/admin/bluemark/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, entry = st.blueMarkQueue.find((a) => a.id === req.params.id); if (!entry) return res.status(404).json({ ok: false, error: 'Not found' });
    const dec = String(req.body?.decision || 'REJECTED').toUpperCase(), days = Math.max(1, Number(req.body?.days || entry.durationDays || 30));
    entry.status = dec; entry.reviewedAt = new Date().toISOString();
    if (dec.startsWith('APPROVED')) activateBlueMark(db, saveDB, st, { actorId: entry.actorId, actorType: entry.actorType, days, plan: entry.planType === 'trial_30d' ? 'trial_30d' : 'paid_renewal', faceScanUrl: entry.faceScanUrl, age: entry.age, gender: entry.gender, city: entry.city, pinHash: entry.pinHash });
    else saveState();
    res.json({ ok: true });
  });

  app.post('/api/v52/admin/exchanges/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, ex = st.giftExchanges.find((x) => x.id === req.params.id); if (!ex || ex.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Not pending' });
    const approve = req.body?.approve === true; ex.status = approve ? 'COMPLETED' : 'REJECTED'; const bal = getCreatorBal(ex.studioId);
    if (approve) {
      bal.exchangedToShopMmk = Number(bal.exchangedToShopMmk || 0) + Number(ex.netToShopMmk || 0);
      const u = (db.users || []).find((x) => x.userId === ex.shopUserId);
      if (u) { u.walletBalanceMmk = Number(u.walletBalanceMmk || 0) + Number(ex.netToShopMmk || 0); u.walletHistory = Array.isArray(u.walletHistory) ? u.walletHistory : []; u.walletHistory.unshift({ id: `wh-${Date.now()}`, type: 'CREDIT', amountMmk: ex.netToShopMmk, balanceAfter: u.walletBalanceMmk, note: `Approved Creator Exchange (${ex.studioId})`, createdAt: new Date().toISOString() }); saveDB(); }
    } else bal.availableMmk += Number(ex.grossMmk || 0);
    saveState(); res.json({ ok: true });
  });

  app.post('/api/v52/admin/withdrawals/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, wd = st.shopWithdrawals.find((w) => w.id === req.params.id); if (!wd || wd.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Not pending' });
    const approve = req.body?.approve === true; wd.status = approve ? 'PAID' : 'REJECTED';
    if (!approve) { const u = (db.users || []).find((x) => x.userId === wd.userId); if (u) { u.walletBalanceMmk = Number(u.walletBalanceMmk || 0) + Number(wd.amountMmk || 0); saveDB(); } }
    saveState(); res.json({ ok: true });
  });

  app.post('/api/v52/admin/gifts/config', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    if (Array.isArray(b.giftCatalog)) st.giftCatalog = b.giftCatalog.map((g) => ({ id: String(g.id || `g-${Date.now()}`).replace(/[^a-z0-9_-]/gi, ''), name: String(g.name || 'Gift').slice(0, 40), labelMy: String(g.labelMy || g.name || 'Gift').slice(0, 60), labelEn: String(g.labelEn || g.name || 'Gift').slice(0, 60), priceMmk: Math.max(0, Number(g.priceMmk || 0)), durationSec: Math.max(3, Math.min(30, Number(g.durationSec || 6))), tier: String(g.tier || 'basic'), color: String(g.color || '#FACC15'), active: g.active !== false }));
    saveState(); res.json({ ok: true });
  });
  app.post('/api/v52/admin/gifts/orders/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), ord = st.giftOrders.find((o) => o.id === req.params.id); if (!ord || ord.status !== 'PENDING') return res.status(400).json({ ok: false, error: 'Not pending' });
    const approve = req.body?.approve === true; ord.status = approve ? 'APPROVED' : 'REJECTED';
    if (approve) {
      const ev = { id: `GFT-${Date.now()}-bank`, roomId: ord.roomId, ownerUserId: ord.ownerUserId, senderId: ord.senderId, senderName: ord.senderName, senderAvatar: ord.senderAvatar, giftKind: ord.giftKind, giftId: ord.giftId, giftName: ord.giftName, amountMmk: ord.amountMmk, durationSec: ord.durationSec || 8, color: ord.color, paymentMethod: 'bank', gameTarget: ord.gameTarget, message: ord.message, createdAt: new Date().toISOString() };
      st.giftLedger.unshift(ev);
      if (ord.giftKind !== 'game' && ord.ownerUserId) { const cb = getCreatorBal(ord.ownerUserId); cb.availableMmk += Number(ord.amountMmk || 0); cb.giftEarnedMmk += Number(ord.amountMmk || 0); cb.totalEarnedMmk += Number(ord.amountMmk || 0); }
      io.to(`room:${ord.roomId}`).emit('live:room-gift', ev); io.emit(`studio:room-gift:${ord.ownerUserId}`, ev);
    }
    saveState(); res.json({ ok: true });
  });
  app.post('/api/v52/admin/reports/:id/action', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, rep = st.reports.find((r) => r.id === req.params.id); if (!rep) return res.status(404).json({ ok: false, error: 'Not found' });
    const action = String(req.body?.action || 'dismiss'), tempHours = Math.max(0, Number(req.body?.tempHours || 0)), reason = String(req.body?.reason || rep.category || 'Violation').slice(0, 160);
    rep.adminAction = tempHours > 0 ? `temp_ban_${tempHours}h` : action; rep.status = 'RESOLVED';
    const applyBan = (tid, hrs) => {
      if (!tid) return; const untilMs = hrs > 0 ? Date.now() + hrs * 3600 * 1000 : null, fr = hrs > 0 ? `ယာယီပိတ် (${hrs}h) — ${reason}` : reason;
      if (tid.startsWith('ST-')) { const sa = (db.studioAccounts || []).find((a) => a.studioId === tid); if (sa) { sa.banned = true; sa.banReason = fr; sa.bannedUntil = untilMs ? new Date(untilMs).toISOString() : null; saveDB(); } }
      else { const u = (db.users || []).find((x) => x.userId === tid); if (u) { u.banned = true; u.banReason = fr; u.bannedUntil = untilMs ? new Date(untilMs).toISOString() : null; saveDB(); } }
      if (untilMs) st.tempBans[tid] = { untilMs, reason: fr }; else delete st.tempBans[tid];
    };
    if (action === 'temp_ban' && rep.targetId) { applyBan(rep.targetId, tempHours || 24); if (rep.roomId) io.emit('studio:force-stop', { roomId: rep.roomId, reason }); }
    else if (action === 'ban_target' && rep.targetId) { applyBan(rep.targetId, 0); if (rep.roomId) io.emit('studio:force-stop', { roomId: rep.roomId, reason }); }
    else if (action === 'stop_live' && rep.roomId) { const rm = (db.liveRooms || []).find((r) => r.id === rep.roomId); if (rm) { rm.isLive = false; saveDB(); } io.emit('studio:force-stop', { roomId: rep.roomId, reason }); }
    saveState(); res.json({ ok: true });
  });
  app.post('/api/v52/admin/appeals/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {}, ap = st.appeals.find((a) => a.id === req.params.id); if (!ap) return res.status(404).json({ ok: false, error: 'Not found' });
    const approve = req.body?.approve === true; ap.status = approve ? 'APPROVED_UNBANNED' : 'REJECTED';
    if (approve) {
      delete st.tempBans[ap.accountId];
      if (ap.accountType === 'studio') { const sa = (db.studioAccounts || []).find((a) => a.studioId === ap.accountId); if (sa) { sa.banned = false; sa.banReason = ''; sa.bannedUntil = null; saveDB(); } }
      else { const u = (db.users || []).find((x) => x.userId === ap.accountId); if (u) { u.banned = false; u.banReason = ''; u.bannedUntil = null; saveDB(); } }
    }
    saveState(); res.json({ ok: true });
  });
}

module.exports = { loadState, getState, geoBlockMiddleware, checkSocketGeo, mountV52Routes, detectActiveTheme };
