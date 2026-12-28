'use strict';
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const DEFAULT_DB = () => ({
  appVersion: '46.0.0',
  users: [],
  studioAccounts: [],
  sessions: {},
  studioSessions: {},
  games: [
    {
      id: 'mlbb',
      name: 'Mobile Legends: Bang Bang',
      category: 'Games',
      badge: 'POPULAR',
      active: true,
      packages: [
        { id: 'ml-86', title: '86 Diamonds', priceMmk: 5200 },
        { id: 'ml-172', title: '172 Diamonds', priceMmk: 10300 },
        { id: 'ml-257', title: '257 Diamonds', priceMmk: 15200 },
        { id: 'ml-wkp', title: 'Weekly Diamond Pass', priceMmk: 6200 },
      ],
    },
    {
      id: 'pubgm',
      name: 'PUBG Mobile',
      category: 'Games',
      badge: 'HOT',
      active: true,
      packages: [
        { id: 'pg-60', title: '60 UC', priceMmk: 3600 },
        { id: 'pg-325', title: '325 UC', priceMmk: 17900 },
        { id: 'pg-660', title: '660 UC', priceMmk: 35500 },
      ],
    },
    {
      id: 'freefire',
      name: 'Free Fire',
      category: 'Games',
      badge: 'INSTANT',
      active: true,
      packages: [
        { id: 'ff-100', title: '100 Diamonds', priceMmk: 3400 },
        { id: 'ff-310', title: '310 Diamonds', priceMmk: 10200 },
        { id: 'ff-520', title: '520 Diamonds', priceMmk: 16900 },
      ],
    },
    {
      id: 'tivo-ai',
      name: 'TIVO AI Subscriptions',
      category: 'AI Services',
      badge: 'PRO',
      active: true,
      packages: [
        { id: 'ai-go', title: 'TIVO AI GO (30 Days)', priceMmk: 12000 },
        { id: 'ai-plus', title: 'TIVO AI PLUS (30 Days)', priceMmk: 29000 },
      ],
    },
  ],
  banks: [
    { id: 'kbzpay', name: 'KBZPay', accountName: 'TIVO OFFICIAL', accountNumber: '09700000001', active: true },
    { id: 'wavepay', name: 'WavePay', accountName: 'TIVO OFFICIAL', accountNumber: '09700000002', active: true },
    { id: 'ayapay', name: 'AYA Pay', accountName: 'TIVO OFFICIAL', accountNumber: '09700000003', active: true },
    { id: 'uab', name: 'uab Visa / Pay', accountName: 'TIVO OFFICIAL', accountNumber: '09700000004', active: true },
  ],
  deposits: [],
  orders: [],
  tournaments: [
    {
      id: 'trn-mlbb-s1',
      title: 'TIVO Official MLBB Championship',
      game: 'MLBB',
      prizePool: '1,000,000 MMK',
      entryFeeMmk: 0,
      maxTeams: 16,
      status: 'OPEN',
      rules: '5v5 Custom Draft Pick • Official TIVO Referee • Fair Play Required',
      createdAt: new Date().toISOString(),
    },
  ],
  registrations: [],
  liveRooms: [],
  highlights: [],
  channelFollowers: {},
  liveReports: [],
  studioConfig: {
    accessMode: 'open',
    maxConcurrentLives: 20,
    allowUserHighlights: true,
    requireTivoShopAccount: true,
  },
  adSettings: {
    enabled: true,
    dailyLimit: 2,
    strictPlatformIsolation: true,
    hideSelfDownloadInNativeApp: true,
  },
  ads: [
    {
      id: 'ad-shop-official',
      platform: 'shop',
      surface: 'web',
      placement: 'interstitial',
      active: true,
      title: 'TIVO SHOP Official App',
      subtitle: 'ဂိမ်းစိန်၊ UC နှင့် Live ကြည့်ရှုမှု အမြန်ဆုံးသုံးရန်',
      promoHeadline: 'TIVO SHOP တရားဝင် Android App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image',
      mediaUrl: '/assets/images/og-banner.png?v=460',
      appIconUrl: '/assets/images/tivo-logo.png?v=460',
      appRating: '4.9',
      appCategory: 'Shopping',
      appDeveloper: 'TIVO Official',
      skipSeconds: 5,
      ctaLabel: 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်',
      ctaUrl: '/',
      fileLabel: 'သွင်းရန် (TIVO SHOP APK)',
      fileUrl: '/api/app-apk',
      fileName: 'TIVO-SHOP.apk',
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ad-studio-official',
      platform: 'studio',
      surface: 'web',
      placement: 'interstitial',
      active: true,
      title: 'TIVO STUDIO Official App',
      subtitle: '1080p HD Live၊ Scoreboard နှင့် ဖုန်း ၂ လုံးချိတ် စနစ်',
      promoHeadline: 'TIVO STUDIO တရားဝင် Broadcaster App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image',
      mediaUrl: '/assets/images/studio-og.png?v=460',
      appIconUrl: '/assets/images/studio-logo.png?v=460',
      appRating: '4.9',
      appCategory: 'Video Tools',
      appDeveloper: 'TIVO STUDIO Official',
      skipSeconds: 5,
      ctaLabel: 'Studio Web ဖွင့်မည်',
      ctaUrl: '/studio.html',
      fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
      fileUrl: '/api/studio-apk',
      fileName: 'TIVO-STUDIO.apk',
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString(),
    },
  ],
  geoRules: {
    enabled: false,
    mode: 'blacklist',
    countries: [],
    regions: [],
    blockedIps: [],
    allowlistIps: [],
    blockMessageMy: 'သင့်ဒေသ/နိုင်ငံမှ ဤဝန်ဆောင်မှုကို ဝင်ရောက်အသုံးပြုခွင့် ယာယီပိတ်ထားပါသည်။',
    blockMessageEn: 'Access from your country or region is restricted by administrator policy.',
  },
  blueMarkQueue: [],
  giftCatalog: [
    { id: 'heart_free', name: 'Heart Burst', label: 'အသဲစတစ်ကာ (အခမဲ့)', priceMmk: 0, tier: 'free', color: '#FB7185', active: true },
    { id: 'rose', name: 'Rose', label: 'နှင်းဆီပန်း', priceMmk: 100, tier: 'basic', color: '#F43F5E', active: true },
    { id: 'fire_heart', name: 'Fire Heart', label: 'မီးတောက်အသဲ', priceMmk: 500, tier: 'silver', color: '#F97316', active: true },
    { id: 'diamond_star', name: 'Diamond Star', label: 'စိန်ကြယ်စင်', priceMmk: 2000, tier: 'gold', color: '#38BDF8', active: true },
    { id: 'golden_crown', name: 'Golden Crown', label: 'ရွှေသရဖူ', priceMmk: 5000, tier: 'epic', color: '#FACC15', active: true },
    { id: 'dragon_trophy', name: 'Dragon Trophy', label: 'နဂါးဆုဖလား', priceMmk: 10000, tier: 'legend', color: '#A855F7', active: true },
  ],
  giftOrders: [],
  giftLedger: [],
  supportMessages: [],
  appUpdate: { enabled: false, latestVersion: '46.0.0', minSupportedVersion: '45.0.0', blockLegacyVersions: false, title: 'TIVO SHOP v46.0.0', changelog: '' },
  studioUpdate: { enabled: false, latestVersion: '46.0.0', minSupportedVersion: '45.0.0', blockLegacyVersions: false, title: 'TIVO STUDIO v46.0.0', changelog: '' },
  logs: [],
});

let dbCache = null;

function loadDB() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const def = DEFAULT_DB();
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      dbCache = {
        ...def,
        ...raw,
        appVersion: '46.0.0',
        studioConfig: { ...def.studioConfig, ...(raw.studioConfig || {}) },
        adSettings: { ...def.adSettings, ...(raw.adSettings || {}) },
        geoRules: { ...def.geoRules, ...(raw.geoRules || {}) },
        appUpdate: { ...def.appUpdate, ...(raw.appUpdate || {}) },
        studioUpdate: { ...def.studioUpdate, ...(raw.studioUpdate || {}) },
      };
      return dbCache;
    }
  } catch (e) {
    console.warn('[dbStore] Failed reading db.json, resetting defaults:', e.message);
  }
  dbCache = def;
  saveDB(dbCache);
  return dbCache;
}

function saveDB(db) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const target = db || dbCache;
    if (!target) return;
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(target, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  } catch (e) {
    console.warn('[dbStore] saveDB failed:', e.message);
  }
}

module.exports = { loadDB, saveDB, DEFAULT_DB };
