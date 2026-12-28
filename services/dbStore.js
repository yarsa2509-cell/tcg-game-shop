const fs = require('fs');
const path = require('path');

let PgPool = null;
try { PgPool = require('pg').Pool; } catch (_) { PgPool = null; }

const DATA_DIR = String(process.env.DATA_DIR || '').trim()
  ? path.resolve(String(process.env.DATA_DIR).trim())
  : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

let pgPool = null;
let pgReady = false;
let pgSaveQueue = Promise.resolve();

function getStorageMode() {
  if (pgReady && pgPool) return 'postgresql+local';
  if (process.env.DATA_DIR) return 'persistent_disk';
  return 'local_atomic_json';
}

function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

function backupBeforeMigration(raw, fromVersion) {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.writeFileSync(path.join(BACKUP_DIR, `db-backup-v${fromVersion || 0}-${stamp}.json`), JSON.stringify(raw, null, 2), 'utf8');
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort();
    while (files.length > 15) {
      try { fs.unlinkSync(path.join(BACKUP_DIR, files.shift())); } catch (_) {}
    }
  } catch (_) {}
}

function migrateDB(raw, defaultDb) {
  if (!raw || typeof raw !== 'object') return deepClone(defaultDb);
  const prevVer = Number(raw.schemaVersion || 12);
  if (prevVer < 16) backupBeforeMigration(raw, prevVer);

  const merged = { ...deepClone(defaultDb), ...raw };
  merged.schemaVersion = 16;
  merged.appVersion = '43.0.0';

  merged.socialLinks = { ...defaultDb.socialLinks, ...(raw.socialLinks || {}) };
  merged.mediaFiles = { ...(raw.mediaFiles || {}) };
  merged.exchangeRates = { ...defaultDb.exchangeRates, ...(raw.exchangeRates || {}) };
  merged.seasonConfig = { autoMode: true, id: 'dec_christmas', targetScope: 'both', userOverrides: {}, ...defaultDb.seasonConfig, ...(raw.seasonConfig || {}) };
  if (!merged.seasonConfig.userOverrides || typeof merged.seasonConfig.userOverrides !== 'object') merged.seasonConfig.userOverrides = {};
  merged.appUpdate = { ...(defaultDb.appUpdate || {}), ...(raw.appUpdate || {}) };
  merged.studioUpdate = { ...(defaultDb.studioUpdate || {}), ...(raw.studioUpdate || {}) };
  merged.appConfig = { ...(defaultDb.appConfig || {}), ...(raw.appConfig || {}) };
  merged.aiIntelligence = { totalChats: 0, learnedFacts: [], topicCounts: {}, activeModel: 'tivo-adaptive-core', ...(raw.aiIntelligence || {}) };
  merged.aiConfig = { voiceEnabled: true, voiceRate: 1.0, voicePitch: 1.0, ...(defaultDb.aiConfig || {}), ...(raw.aiConfig || {}) };
  merged.paymentConfig = { allBanksEnabled: true, ...(defaultDb.paymentConfig || {}), ...(raw.paymentConfig || {}) };
  if (raw.vapidKeys && raw.vapidKeys.publicKey && raw.vapidKeys.privateKey) {
    merged.vapidKeys = { publicKey: raw.vapidKeys.publicKey, privateKey: raw.vapidKeys.privateKey };
  }
  merged.regularLive = { ...defaultDb.regularLive, ...(raw.regularLive || {}) };
  merged.liveMatch = { ...defaultDb.liveMatch, ...(raw.liveMatch || {}) };
  merged.liveMatch.teamA = { ...defaultDb.liveMatch.teamA, ...(raw.liveMatch?.teamA || {}) };
  merged.liveMatch.teamB = { ...defaultDb.liveMatch.teamB, ...(raw.liveMatch?.teamB || {}) };
  merged.liveMatch.adBanner = { ...defaultDb.liveMatch.adBanner, ...(raw.liveMatch?.adBanner || {}) };
  merged.liveMatch.streamSources = { ...defaultDb.liveMatch.streamSources, ...(raw.liveMatch?.streamSources || {}) };

  ['regularLive', 'liveMatch'].forEach((k) => {
    merged[k].userReactions = merged[k].userReactions && typeof merged[k].userReactions === 'object' ? merged[k].userReactions : {};
    merged[k].reactions = { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0, ...(merged[k].reactions || {}) };
  });

  const existingBanks = Array.isArray(raw.banks) && raw.banks.length ? deepClone(raw.banks) : deepClone(defaultDb.banks);
  existingBanks.forEach((b) => { if (!b.currency) b.currency = (b.key === 'krungthai' || b.key === 'truemoney') ? 'THB' : b.key === 'visa' ? 'USD' : 'MMK'; if (b.enabled === undefined) b.enabled = true; });
  defaultDb.banks.forEach((defB) => { if (!existingBanks.find((x) => x.key === defB.key)) existingBanks.push(deepClone(defB)); });
  merged.banks = existingBanks;

  const existingGames = Array.isArray(raw.games) && raw.games.length ? deepClone(raw.games) : deepClone(defaultDb.games);
  existingGames.forEach((g) => { if (!Array.isArray(g.packages)) g.packages = []; if (g.active === undefined) g.active = true; });
  defaultDb.games.forEach((defG) => {
    if (!existingGames.find((x) => x.key === defG.key)) existingGames.push(deepClone(defG));
  });
  merged.games = existingGames;

  [
    'gameEvents', 'tournaments', 'registrations', 'wagers', 'wagerRequests',
    'orders', 'deposits', 'suspiciousQueue', 'users', 'sessions',
    'pushSubscriptions', 'supportThreads', 'comments', 'regularComments',
    'reports', 'bans', 'appeals', 'highlights', 'systemLogs'
  ].forEach((k) => {
    merged[k] = Array.isArray(raw[k]) ? raw[k] : (Array.isArray(defaultDb[k]) ? deepClone(defaultDb[k]) : []);
  });

  // Backfill unique 4-digit regCode & country/customLinks on existing registrations
  const usedRegCodes = new Set(merged.registrations.map((r) => String(r.regCode || '')).filter((c) => /^\d{4}$/.test(c)));
  merged.registrations.forEach((r) => {
    if (!/^\d{4}$/.test(String(r.regCode || ''))) {
      let code = '';
      for (let k = 0; k < 500; k++) {
        const cand = String(1000 + Math.floor(Math.random() * 9000));
        if (!usedRegCodes.has(cand)) { code = cand; break; }
      }
      if (!code) code = String(1000 + (usedRegCodes.size % 9000));
      usedRegCodes.add(code);
      r.regCode = code;
    }
    if (!r.country) r.country = 'Myanmar';
    if (!Array.isArray(r.customLinks)) r.customLinks = [];
  });

  // Backfill v13 Wager fields without losing existing wagers
  merged.wagers.forEach((w) => {
    if (!Array.isArray(w.messages)) w.messages = [];
    if (!Array.isArray(w.paymentProofs)) w.paymentProofs = [];
    if (!Array.isArray(w.challengers)) w.challengers = [];
    if (w.autoJoin === undefined) w.autoJoin = true;
    if (!w.heroA) w.heroA = { key: '', name: '', role: '', image: '' };
    if (!w.heroB) w.heroB = { key: '', name: '', role: '', image: '' };
    if (w.posterUrl === undefined) w.posterUrl = '';
    if (w.videoUrl === undefined) w.videoUrl = '';
    if (w.directLink === undefined) w.directLink = '';
    if (w.scheduleTime === undefined) w.scheduleTime = '';
    if (w.laneOrMap === undefined) w.laneOrMap = '';
    if (w.escrowLockedMmk === undefined) w.escrowLockedMmk = 0;
    if (!Array.isArray(w.escrowContributors)) w.escrowContributors = [];
  });

  // Ensure default seasonal banners on initial gameEvents if empty
  merged.gameEvents.forEach((e) => {
    if (!e.posterUrl) {
      if (e.gameKey === 'mlbb') e.posterUrl = '/assets/images/event-mlbb-season.png';
      else if (e.gameKey === 'pubg') e.posterUrl = '/assets/images/event-pubg-season.png';
      else if (e.gameKey === 'freefire') e.posterUrl = '/assets/images/event-ff-season.png';
    }
  });

  merged.highlights.forEach((h) => {
    if (typeof h.views !== 'number') h.views = 0;
    if (typeof h.likes !== 'number') h.likes = 0;
    if (!Array.isArray(h.likedBy)) h.likedBy = [];
    if (!h.duration) h.duration = '';
  });
  return merged;
}

function writeAtomicLocal(data) {
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function loadLocalDB(defaultDb) {
  try {
    if (fs.existsSync(DB_PATH)) {
      const migrated = migrateDB(JSON.parse(fs.readFileSync(DB_PATH, 'utf8')), defaultDb);
      writeAtomicLocal(migrated);
      return migrated;
    }
  } catch (e) { console.error('Local DB load warning:', e.message); }
  const fresh = migrateDB(defaultDb, defaultDb);
  writeAtomicLocal(fresh);
  return fresh;
}

async function initCloudSync(currentDb, defaultDb, onHydrate) {
  const dbUrl = String(process.env.DATABASE_URL || '').trim();
  if (!dbUrl || !PgPool) return false;
  try {
    pgPool = new PgPool({
      connectionString: dbUrl,
      ssl: dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
      max: 4,
    });
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS tivo_state_store (
        store_key TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const res = await pgPool.query('SELECT payload FROM tivo_state_store WHERE store_key = $1', ['main_db']);
    pgReady = true;
    if (res.rows && res.rows[0] && res.rows[0].payload) {
      const cloudDb = migrateDB(res.rows[0].payload, defaultDb);
      writeAtomicLocal(cloudDb);
      onHydrate && onHydrate(cloudDb);
      console.log('TIVO v13 DB hydrated from Supabase/PostgreSQL (zero-data-loss active).');
    } else {
      await persistCloud(currentDb);
      console.log('TIVO v13 DB initialized in PostgreSQL cloud store.');
    }
    return true;
  } catch (e) {
    console.error('PostgreSQL cloud sync fallback:', e.message);
    pgReady = false;
    return false;
  }
}

function persistCloud(data) {
  if (!pgReady || !pgPool) return Promise.resolve();
  const snapshot = JSON.stringify(data);
  pgSaveQueue = pgSaveQueue
    .then(() =>
      pgPool.query(
        `INSERT INTO tivo_state_store (store_key, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (store_key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        ['main_db', snapshot]
      )
    )
    .catch((err) => console.error('Cloud DB sync error:', err.message));
  return pgSaveQueue;
}

function saveDB(data) {
  try { writeAtomicLocal(data); } catch (e) { console.error('Local saveDB error:', e.message); }
  persistCloud(data);
}

module.exports = { DATA_DIR, DB_PATH, BACKUP_DIR, getStorageMode, migrateDB, loadLocalDB, initCloudSync, saveDB, backupBeforeMigration };
