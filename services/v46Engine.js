'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'v46-state.json');
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');

const DEFAULT_GIFTS = [
  { id: 'heart_free', name: 'Heart Burst', label: 'အသဲစတစ်ကာ (အခမဲ့)', priceMmk: 0, tier: 'free', color: '#FB7185', active: true },
  { id: 'rose', name: 'Rose', label: 'နှင်းဆီပန်း', priceMmk: 100, tier: 'basic', color: '#F43F5E', active: true },
  { id: 'fire_heart', name: 'Fire Heart', label: 'မီးတောက်အသဲ', priceMmk: 500, tier: 'silver', color: '#F97316', active: true },
  { id: 'diamond_star', name: 'Diamond Star', label: 'စိန်ကြယ်စင်', priceMmk: 2000, tier: 'gold', color: '#38BDF8', active: true },
  { id: 'golden_crown', name: 'Golden Crown', label: 'ရွှေသရဖူ', priceMmk: 5000, tier: 'epic', color: '#FACC15', active: true },
  { id: 'dragon_trophy', name: 'Dragon Trophy', label: 'နဂါးဆုဖလား', priceMmk: 10000, tier: 'legend', color: '#A855F7', active: true },
];

const DEFAULT_STATE = () => ({
  version: '46.0.0',
  adSettings: {
    enabled: true,
    dailyLimit: 2,
    cooldownMinutes: 20,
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
      subtitle: 'ဂိမ်းစိန်၊ UC နှင့် AI ဝန်ဆောင်မှုများ ပိုမြန်ဆန်စွာ အသုံးပြုရန်',
      promoHeadline: 'TIVO SHOP တရားဝင် Android App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image',
      mediaUrl: '/assets/images/og-banner.png?v=460',
      appIconUrl: '/assets/images/tivo-logo.png?v=460',
      appRating: '4.9',
      appCategory: 'Shopping',
      appDeveloper: 'TIVO Official',
      fileSizeLabel: 'APK',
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
      subtitle: 'HD 1080p Live၊ Scoreboard နှင့် ဖုန်း ၂ လုံးချိတ် ထုတ်လွှင့်စနစ်',
      promoHeadline: 'TIVO STUDIO တရားဝင် Broadcaster App ကို ဖုန်းထဲ တိုက်ရိုက်သွင်းယူပါ',
      mediaType: 'image',
      mediaUrl: '/assets/images/studio-og.png?v=460',
      appIconUrl: '/assets/images/studio-logo.png?v=460',
      appRating: '4.9',
      appCategory: 'Video Tools',
      appDeveloper: 'TIVO STUDIO Official',
      fileSizeLabel: 'APK',
      skipSeconds: 5,
      ctaLabel: 'Live Studio ဖွင့်မည်',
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
    blockMessageEn: 'Access from your country or region is currently restricted by administrator policy.',
  },
  blueMarkQueue: [],
  giftCatalog: DEFAULT_GIFTS,
  giftOrders: [],
  giftLedger: [],
  updatedAt: new Date().toISOString(),
});

let state = null;
const geoCache = new Map();

function ensureDir(d) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

function loadState() {
  ensureDir(DATA_DIR);
  ensureDir(UPLOAD_DIR);
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const def = DEFAULT_STATE();
      state = {
        ...def,
        ...raw,
        adSettings: { ...def.adSettings, ...(raw.adSettings || {}) },
        geoRules: { ...def.geoRules, ...(raw.geoRules || {}) },
        ads: Array.isArray(raw.ads) ? raw.ads : def.ads,
        blueMarkQueue: Array.isArray(raw.blueMarkQueue) ? raw.blueMarkQueue : [],
        giftCatalog: Array.isArray(raw.giftCatalog) && raw.giftCatalog.length ? raw.giftCatalog : def.giftCatalog,
        giftOrders: Array.isArray(raw.giftOrders) ? raw.giftOrders : [],
        giftLedger: Array.isArray(raw.giftLedger) ? raw.giftLedger : [],
      };
      return state;
    }
  } catch (e) {
    console.warn('[v46Engine] Failed loading state, using defaults:', e.message);
  }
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
  } catch (e) {
    console.warn('[v46Engine] saveState failed:', e.message);
  }
}

function getState() {
  return state || loadState();
}

function extractClientIp(reqOrHeaders) {
  const hdrs = reqOrHeaders?.headers || reqOrHeaders || {};
  const xff = String(hdrs['x-forwarded-for'] || hdrs['x-real-ip'] || '').split(',')[0].trim();
  const raw = xff || String(reqOrHeaders?.ip || reqOrHeaders?.socket?.remoteAddress || reqOrHeaders?.handshake?.address || '').trim();
  return raw.replace(/^::ffff:/i, '');
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fc|fd)/i.test(ip);
}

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

async function resolveGeo(reqOrHandshake) {
  const hdrs = reqOrHandshake?.headers || {};
  const ip = extractClientIp(reqOrHandshake);
  const hdrCountry = String(
    hdrs['cf-ipcountry'] || hdrs['x-vercel-ip-country'] || hdrs['x-appengine-country'] || hdrs['x-geo-country'] || hdrs['cloudfront-viewer-country'] || ''
  ).trim().toUpperCase();
  const hdrRegion = String(
    hdrs['x-vercel-ip-country-region'] || hdrs['x-appengine-region'] || hdrs['x-geo-region'] || ''
  ).trim();
  if (hdrCountry && hdrCountry !== 'XX' && hdrCountry !== 'T1') {
    return { ip, country: hdrCountry, region: hdrRegion, source: 'header' };
  }
  if (!ip || isPrivateIp(ip)) {
    return { ip, country: '', region: '', source: 'local' };
  }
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
        const data = {
          ip,
          country: String(j.country_code || '').toUpperCase(),
          region: [j.region, j.city].filter(Boolean).join(', '),
          source: 'ipwho.is',
        };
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
  const allowIps = Array.isArray(rules.allowlistIps) ? rules.allowlistIps : [];
  if (ip && allowIps.some((r) => ipMatchesRule(ip, r))) return { blocked: false, reason: 'IP in allowlist' };

  const blockIps = Array.isArray(rules.blockedIps) ? rules.blockedIps : [];
  if (ip && blockIps.some((r) => ipMatchesRule(ip, r))) return { blocked: true, reason: `IP blocked (${ip})` };

  const c = String(country || '').trim().toUpperCase();
  const rText = String(region || '').trim().toLowerCase();
  const countries = (Array.isArray(rules.countries) ? rules.countries : []).map((x) => String(x || '').trim().toUpperCase()).filter(Boolean);
  const regions = (Array.isArray(rules.regions) ? rules.regions : []).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);

  const countryMatch = Boolean(c && countries.includes(c));
  const regionMatch = Boolean(rText && regions.some((rg) => rText.includes(rg)));

  if (rules.mode === 'whitelist') {
    if (!c && !countries.length) return { blocked: false, reason: 'No whitelist countries' };
    if (countryMatch || regionMatch) return { blocked: false, reason: 'Matched whitelist' };
    return { blocked: true, reason: c ? `Country ${c} not in whitelist` : 'Unknown country blocked by whitelist' };
  }

  if (countryMatch) return { blocked: true, reason: `Country blocked (${c})` };
  if (regionMatch) return { blocked: true, reason: `Region blocked (${region})` };
  return { blocked: false, reason: 'Allowed' };
}

function isGeoExemptPath(pathname) {
  const p = String(pathname || '').toLowerCase();
  return (
    p === '/admin' || p === '/admin.html' ||
    p.startsWith('/api/admin') || p.startsWith('/api/v46/admin') ||
    p.startsWith('/css/admin') || p.startsWith('/js/admin') ||
    p.startsWith('/js/tivo-v46-admin') || p.startsWith('/assets/') ||
    p === '/favicon.ico' || p === '/robots.txt'
  );
}

function geoBlockMiddleware() {
  return async (req, res, next) => {
    try {
      const rules = getState().geoRules;
      if (!rules || !rules.enabled) return next();
      if (isGeoExemptPath(req.path)) return next();
      const geo = await resolveGeo(req);
      const verdict = evaluateGeoRules(geo, rules);
      if (!verdict.blocked) return next();
      const msgMy = rules.blockMessageMy || 'သင့်ဒေသ/နိုင်ငံမှ ဝင်ရောက်ခွင့် ပိတ်ထားပါသည်။';
      const msgEn = rules.blockMessageEn || 'Access restricted in your region.';
      if (req.path.startsWith('/api/')) {
        return res.status(451).json({ ok: false, geoBlocked: true, country: geo.country, region: geo.region, reason: verdict.reason, error: `${msgMy} (${msgEn})` });
      }
      return res.status(451).send(`<!DOCTYPE html><html lang="my"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Access Restricted</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#060A14;color:#F8FAFC;font-family:system-ui,'Noto Sans Myanmar',sans-serif;padding:20px;text-align:center}.card{max-width:440px;width:100%;background:#0F172A;border:1px solid rgba(244,63,94,.45);border-radius:18px;padding:28px}.code{display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(244,63,94,.16);color:#FB7185;font-weight:800;font-size:12px;margin-bottom:14px}h1{font-size:20px;margin:0 0 10px}p{font-size:14px;line-height:1.6;color:#CBD5E1;margin:6px 0}.meta{margin-top:16px;padding-top:12px;border-top:1px solid rgba(148,163,184,.2);font-size:12px;color:#94A3B8}</style></head><body><div class="card"><div class="code">HTTP 451 • REGIONAL RESTRICTION</div><h1>ဝင်ရောက်ခွင့် ပိတ်ပင်ထားပါသည်</h1><p>${msgMy}</p><p style="color:#94A3B8;font-size:13px;">${msgEn}</p><div class="meta">Region: ${geo.country || 'N/A'}${geo.region ? ' / ' + geo.region : ''} • Policy: ${verdict.reason}</div></div></body></html>`);
    } catch (_) {
      return next();
    }
  };
}

async function checkSocketGeo(socket) {
  const rules = getState().geoRules;
  if (!rules || !rules.enabled) return { blocked: false };
  const geo = await resolveGeo(socket.handshake);
  return evaluateGeoRules(geo, rules);
}

function saveBase64Asset(dataUrl, prefix = 'v46', allowedExts = ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'apk', 'pdf', 'zip']) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/i);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 52 * 1024 * 1024) throw new Error('File too large (max 50MB base64)');
  const map = {
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
    'video/mp4': 'mp4', 'video/webm': 'webm',
    'application/vnd.android.package-archive': 'apk',
    'application/octet-stream': 'bin', 'application/pdf': 'pdf', 'application/zip': 'zip',
  };
  let ext = map[mime] || 'bin';
  if (ext !== 'bin' && !allowedExts.includes(ext)) throw new Error(`Unsupported file type: ${mime}`);
  ensureDir(UPLOAD_DIR);
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { url: `/uploads/${name}`, fileName: name, sizeBytes: buf.length, mime };
}

function computeBlueMarkRisk({ user, handle, socialProofUrl, contactEmail, contactPhone, deviceHash, ip, recentApps }) {
  let score = 0;
  const signals = [];
  const createdMs = user?.createdAt ? Date.parse(user.createdAt) : 0;
  const ageDays = createdMs ? Math.max(0, Math.floor((Date.now() - createdMs) / 86400000)) : 0;
  if (ageDays < 1) { score += 30; signals.push('New account (<24h)'); }
  else if (ageDays < 7) { score += 15; signals.push(`Young account (${ageDays}d)`); }
  else { signals.push(`Account age: ${ageDays}d`); }

  if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|instagram\.com|x\.com|twitter\.com|t\.me)\//i.test(String(socialProofUrl || ''))) {
    score += 22; signals.push('External/unrecognized social URL');
  } else {
    signals.push('Verified social platform URL format');
  }
  if (!contactEmail || !contactEmail.includes('@')) { score += 18; signals.push('No valid email'); }
  if (!contactPhone || contactPhone.replace(/\D/g, '').length < 7) { score += 10; signals.push('No phone number'); }
  const dupDevice = recentApps.filter((a) => a.deviceHash === deviceHash && Date.now() - Date.parse(a.createdAt) < 7 * 86400000).length;
  if (dupDevice > 0) { score += 25; signals.push(`Repeated device (${dupDevice} apps / 7d)`); }
  const dupIp = recentApps.filter((a) => a.ip === ip && Date.now() - Date.parse(a.createdAt) < 24 * 3600000).length;
  if (dupIp > 1) { score += 20; signals.push(`Repeated IP (${dupIp} apps / 24h)`); }
  if (String(handle || '').length < 3) { score += 12; signals.push('Short handle'); }
  score = Math.min(100, score);
  const level = score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';
  return { score, level, signals, ageDays };
}

function mountV46Routes(app, io, hooks = {}) {
  loadState();
  const {
    requireAdmin = (req, res, next) => res.status(401).json({ ok: false, error: 'Admin auth required' }),
    getDb = () => ({}),
    saveDB = () => {},
    getAuthUser = () => null,
    getAuthStudioAccount = () => null,
  } = hooks;

  app.get('/api/v46/ads', (req, res) => {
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
  });

  app.post('/api/v46/ads/:id/track', (req, res) => {
    const st = getState();
    const ad = st.ads.find((x) => x.id === req.params.id);
    if (!ad) return res.status(404).json({ ok: false });
    const ev = req.body?.event === 'click' ? 'clicks' : 'impressions';
    ad[ev] = Number(ad[ev] || 0) + 1;
    if ((ad.impressions + ad.clicks) % 3 === 0) saveState();
    res.json({ ok: true, [ev]: ad[ev] });
  });

  app.get('/api/v46/gifts/catalog', (req, res) => {
    const st = getState();
    const db = getDb() || {};
    const banks = [db.paymentMethods, db.banks, db.bankAccounts, db.paymentAccounts, db.settings?.banks].find((x) => Array.isArray(x) && x.length) || [];
    res.json({
      ok: true,
      gifts: st.giftCatalog.filter((g) => g.active !== false),
      banks: banks.filter((b) => b && b.active !== false).map((b) => ({
        id: b.id || b.name,
        name: b.name || b.bankName || 'Bank',
        accountName: b.accountName || b.holder || '',
        accountNumber: b.accountNumber || b.number || b.phone || '',
        logoUrl: b.logoUrl || b.icon || '',
      })),
    });
  });

  app.post('/api/v46/live/gift', (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ ok: false, error: 'လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ' });
    const st = getState();
    const db = getDb() || {};
    const b = req.body || {};
    const roomId = String(b.roomId || '').trim();
    const gift = st.giftCatalog.find((g) => g.id === String(b.giftId || 'heart_free') && g.active !== false);
    if (!gift) return res.status(404).json({ ok: false, error: 'Gift not found' });

    const rm = (db.liveRooms || []).find((r) => r.id === roomId) || { id: roomId || 'general', title: 'TIVO Live', channelName: 'Creator', ownerUserId: '' };
    const message = String(b.message || '').trim().slice(0, 140);
    const paymentMethod = b.paymentMethod === 'bank' ? 'bank' : 'wallet';
    const cost = Number(gift.priceMmk || 0);

    if (cost === 0 || paymentMethod === 'wallet') {
      if (cost > 0) {
        const bal = Number(user.walletBalanceMmk || 0);
        if (bal < cost) {
          return res.status(400).json({ ok: false, insufficientBalance: true, error: `TIVO Wallet လက်ကျန်ငွေ မလုံလောက်ပါ (လက်ကျန် ${bal.toLocaleString()} MMK)` });
        }
        user.walletBalanceMmk = bal - cost;
        user.walletHistory = Array.isArray(user.walletHistory) ? user.walletHistory : [];
        user.walletHistory.unshift({
          id: `wh-${Date.now()}`,
          type: 'DEBIT',
          amountMmk: cost,
          balanceAfter: user.walletBalanceMmk,
          note: `Live Gift: ${gift.name} → ${rm.channelName || rm.title}`,
          createdAt: new Date().toISOString(),
        });
        const stAcc = (db.studioAccounts || []).find((a) => a.studioId === rm.ownerUserId);
        if (stAcc) {
          stAcc.giftEarningsMmk = Number(stAcc.giftEarningsMmk || 0) + cost;
          const hostUser = stAcc.linkedTivoUserId ? (db.users || []).find((x) => x.userId === stAcc.linkedTivoUserId) : null;
          if (hostUser && hostUser.userId !== user.userId) {
            hostUser.walletBalanceMmk = Number(hostUser.walletBalanceMmk || 0) + cost;
          }
        }
        saveDB();
      }
      const evObj = {
        id: `gft-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        roomId: rm.id,
        senderId: user.userId,
        senderName: user.name || 'Viewer',
        senderAvatar: user.avatar || '/assets/images/tivo-logo.png?v=460',
        giftId: gift.id,
        giftName: gift.name,
        giftLabel: gift.label,
        amountMmk: cost,
        paymentMethod: cost === 0 ? 'free' : 'wallet',
        tier: gift.tier,
        color: gift.color,
        message,
        createdAt: new Date().toISOString(),
      };
      st.giftLedger.unshift(evObj);
      st.giftLedger = st.giftLedger.slice(0, 300);
      saveState();
      io.to(`room:${rm.id}`).emit('live:room-gift', evObj);
      io.emit(`studio:room-gift:${rm.ownerUserId}`, evObj);
      return res.json({ ok: true, mode: 'instant', gift: evObj, walletBalanceMmk: Number(user.walletBalanceMmk || 0) });
    }

    const bankName = String(b.bankName || 'KBZPay').trim().slice(0, 48);
    const txId = String(b.txId || '').trim().slice(0, 80);
    if (!txId || txId.length < 4) return res.status(400).json({ ok: false, error: 'ငွေလွှဲ Transaction ID ထည့်ပေးပါ' });
    let slipUrl = '';
    if (b.slipBase64) {
      try {
        const sv = saveBase64Asset(b.slipBase64, 'gift-slip', ['png', 'jpg', 'jpeg', 'webp']);
        if (sv) slipUrl = sv.url;
      } catch (e) {
        return res.status(400).json({ ok: false, error: e.message });
      }
    }
    const order = {
      id: `GORD-${Date.now()}`,
      status: 'PENDING',
      roomId: rm.id,
      roomTitle: rm.title || 'Live Room',
      ownerUserId: rm.ownerUserId || '',
      senderId: user.userId,
      senderName: user.name || 'Viewer',
      senderAvatar: user.avatar || '/assets/images/tivo-logo.png?v=460',
      giftId: gift.id,
      giftName: gift.name,
      giftLabel: gift.label,
      amountMmk: cost,
      color: gift.color,
      tier: gift.tier,
      message,
      bankName,
      txId,
      slipUrl,
      createdAt: new Date().toISOString(),
    };
    st.giftOrders.unshift(order);
    st.giftOrders = st.giftOrders.slice(0, 200);
    saveState();
    io.emit('admin:v46-gift-order', order);
    return res.json({ ok: true, mode: 'pending_bank', order, message: 'ဘဏ်ငွေလွှဲ လက်ဆောင်တင်သွင်းပြီးပါပြီ — Admin စစ်ဆေးအတည်ပြုပြီးသည်နှင့် Live စခရင်ပေါ် တိုက်ရိုက်ပေါ်ပါမည်။' });
  });

  app.get('/api/v46/bluemark/status', (req, res) => {
    const user = getAuthUser(req);
    const studio = getAuthStudioAccount(req);
    const actorId = studio?.studioId || user?.userId || '';
    if (!actorId) return res.status(401).json({ ok: false, error: 'Login required' });
    const apps = getState().blueMarkQueue.filter((a) => a.actorId === actorId).slice(0, 5);
    res.json({ ok: true, actorId, actorType: studio ? 'studio' : 'user', verified: Boolean(studio ? studio.studioVerified : user?.verified), applications: apps });
  });

  app.post('/api/v46/bluemark/apply', (req, res) => {
    const user = getAuthUser(req);
    const studio = getAuthStudioAccount(req);
    if (!user && !studio) return res.status(401).json({ ok: false, error: 'အကောင့်ဝင်ပြီးမှ လျှောက်ထားနိုင်ပါသည်' });
    const b = req.body || {};
    if (b.nrcImage || b.idCardImage || b.passportImage || b.documentBase64) {
      return res.status(400).json({ ok: false, error: 'မှတ်ပုံတင်/အထောက်အထားပုံ တင်ရန် မလိုအပ်ပါ (Zero-ID Verification Only)' });
    }
    const actorId = studio?.studioId || user.userId;
    const actorType = studio ? 'studio' : 'user';
    const channelName = String(b.channelName || studio?.channelName || user?.name || '').trim().slice(0, 60);
    const handle = String(b.handle || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 28);
    const category = String(b.category || 'Creator').trim().slice(0, 40);
    const socialProofUrl = String(b.socialProofUrl || '').trim().slice(0, 220);
    const contactEmail = String(b.contactEmail || studio?.email || user?.email || '').trim().toLowerCase();
    const contactPhone = String(b.contactPhone || studio?.phone || user?.phone || '').trim().slice(0, 32);
    const note = String(b.note || '').trim().slice(0, 260);
    if (!channelName || channelName.length < 2) return res.status(400).json({ ok: false, error: 'အမည်/Channel အမည် ထည့်ပေးပါ' });
    if (!handle || handle.length < 3) return res.status(400).json({ ok: false, error: 'Handle (@username) အနည်းဆုံး ၃ လုံး ထည့်ပေးပါ' });
    if (!b.pledgeAccepted) return res.status(400).json({ ok: false, error: 'လုံခြုံရေး စည်းကမ်းချက်များကို သဘောတူရန် အမှန်ခြစ်ပါ' });

    const st = getState();
    const ip = extractClientIp(req);
    const ua = String(req.headers['user-agent'] || '').slice(0, 120);
    const deviceHash = crypto.createHash('sha256').update(`${b.deviceSeed || ua}|${ip}`).digest('hex').slice(0, 16);

    if (st.blueMarkQueue.find((a) => a.actorId === actorId && a.status === 'PENDING')) {
      return res.status(409).json({ ok: false, error: 'စိစစ်နေဆဲ လျှောက်လွှာတစ်ခု ရှိနေပါသည် (Admin စစ်ဆေးမှုကို စောင့်ပေးပါ)' });
    }
    if (st.blueMarkQueue.find((a) => a.handle === handle && a.actorId !== actorId && String(a.status).startsWith('APPROVED'))) {
      return res.status(409).json({ ok: false, error: `@${handle} ကို အခြားအကောင့်က အသုံးပြုပြီးဖြစ်ပါသည်` });
    }

    const risk = computeBlueMarkRisk({ user: studio || user, handle, socialProofUrl, contactEmail, contactPhone, deviceHash, ip, recentApps: st.blueMarkQueue });
    const entry = {
      id: `BM-${Date.now()}`, actorId, actorType, channelName, handle, category, socialProofUrl, contactEmail, contactPhone, note,
      deviceHash, ip, riskScore: risk.score, riskLevel: risk.level, securitySignals: risk.signals, accountAgeDays: risk.ageDays,
      status: 'PENDING', adminNote: '', createdAt: new Date().toISOString(),
    };
    st.blueMarkQueue.unshift(entry);
    st.blueMarkQueue = st.blueMarkQueue.slice(0, 200);
    saveState();
    io.emit('admin:v46-bluemark', entry);
    res.json({ ok: true, application: entry });
  });

  app.get('/api/v46/admin/state', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, state: getState() });
  });

  app.post('/api/v46/admin/upload', requireAdmin, (req, res) => {
    try {
      const sv = saveBase64Asset(req.body?.dataUrl, req.body?.prefix || 'ad');
      if (!sv) return res.status(400).json({ ok: false, error: 'Invalid base64 dataUrl' });
      res.json({ ok: true, ...sv });
    } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
  });

  app.post('/api/v46/admin/ads/settings', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    st.adSettings = {
      enabled: b.enabled !== false,
      dailyLimit: Math.max(1, Math.min(20, Number(b.dailyLimit || 2))),
      cooldownMinutes: Math.max(0, Math.min(240, Number(b.cooldownMinutes ?? 20))),
      strictPlatformIsolation: b.strictPlatformIsolation !== false,
      hideSelfDownloadInNativeApp: b.hideSelfDownloadInNativeApp !== false,
    };
    saveState();
    io.emit('v46:ads-updated', st.adSettings);
    res.json({ ok: true, adSettings: st.adSettings });
  });

  app.post('/api/v46/admin/ads', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    const title = String(b.title || '').trim();
    if (!title) return res.status(400).json({ ok: false, error: 'ကြော်ငြာ/App အမည် ထည့်ပါ' });
    const id = b.id || `ad-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const existing = st.ads.find((x) => x.id === id);
    const adObj = {
      id,
      platform: ['shop', 'studio', 'both'].includes(b.platform) ? b.platform : 'shop',
      surface: ['web', 'app', 'both'].includes(b.surface) ? b.surface : 'web',
      placement: ['interstitial', 'top_banner', 'feed_inline', 'bottom_dock', 'all'].includes(b.placement) ? b.placement : 'interstitial',
      active: b.active !== false,
      title: title.slice(0, 80),
      subtitle: String(b.subtitle || '').trim().slice(0, 140),
      promoHeadline: String(b.promoHeadline || '').trim().slice(0, 180),
      mediaType: b.mediaType === 'video' ? 'video' : 'image',
      mediaUrl: String(b.mediaUrl || '/assets/images/og-banner.png?v=460').trim(),
      appIconUrl: String(b.appIconUrl || (b.platform === 'studio' ? '/assets/images/studio-logo.png?v=460' : '/assets/images/tivo-logo.png?v=460')).trim(),
      appRating: String(b.appRating || '4.9').trim().slice(0, 8),
      appCategory: String(b.appCategory || 'App').trim().slice(0, 32),
      appDeveloper: String(b.appDeveloper || 'TIVO Official').trim().slice(0, 48),
      fileSizeLabel: String(b.fileSizeLabel || '').trim().slice(0, 24),
      skipSeconds: Math.max(0, Math.min(600, Number(b.skipSeconds ?? 5))),
      ctaLabel: String(b.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ရန်').trim().slice(0, 40),
      ctaUrl: String(b.ctaUrl || '').trim(),
      fileLabel: String(b.fileLabel || 'သွင်းရန်').trim().slice(0, 40),
      fileUrl: String(b.fileUrl || '').trim(),
      fileName: String(b.fileName || '').trim().slice(0, 80),
      impressions: existing ? Number(existing.impressions || 0) : 0,
      clicks: existing ? Number(existing.clicks || 0) : 0,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };
    if (existing) Object.assign(existing, adObj);
    else st.ads.unshift(adObj);
    saveState();
    io.emit('v46:ads-updated', st.adSettings);
    res.json({ ok: true, ad: adObj, ads: st.ads });
  });

  app.delete('/api/v46/admin/ads/:id', requireAdmin, (req, res) => {
    const st = getState();
    st.ads = st.ads.filter((x) => x.id !== req.params.id);
    saveState();
    io.emit('v46:ads-updated', st.adSettings);
    res.json({ ok: true, ads: st.ads });
  });

  app.post('/api/v46/admin/geo', requireAdmin, (req, res) => {
    const st = getState(), b = req.body || {};
    const splitClean = (v, upper = false) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\n]+/)).map((x) => (upper ? String(x).trim().toUpperCase() : String(x).trim())).filter(Boolean))];
    st.geoRules = {
      enabled: Boolean(b.enabled),
      mode: b.mode === 'whitelist' ? 'whitelist' : 'blacklist',
      countries: splitClean(b.countries, true),
      regions: splitClean(b.regions, false),
      blockedIps: splitClean(b.blockedIps, false),
      allowlistIps: splitClean(b.allowlistIps, false),
      blockMessageMy: String(b.blockMessageMy || st.geoRules.blockMessageMy).trim().slice(0, 240),
      blockMessageEn: String(b.blockMessageEn || st.geoRules.blockMessageEn).trim().slice(0, 240),
    };
    saveState();
    res.json({ ok: true, geoRules: st.geoRules });
  });

  app.get('/api/v46/admin/geo/test', requireAdmin, async (req, res) => {
    const st = getState();
    const liveGeo = await resolveGeo(req);
    const probe = {
      ip: String(req.query.ip || liveGeo.ip || '').trim(),
      country: String(req.query.country || liveGeo.country || '').trim().toUpperCase(),
      region: String(req.query.region || liveGeo.region || '').trim(),
    };
    res.json({ ok: true, probe, liveGeo, verdict: evaluateGeoRules(probe, st.geoRules) });
  });

  app.post('/api/v46/admin/bluemark/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {};
    const entry = st.blueMarkQueue.find((a) => a.id === req.params.id);
    if (!entry) return res.status(404).json({ ok: false, error: 'Application not found' });
    const decision = String(req.body?.decision || 'REJECTED').toUpperCase();
    const adminNote = String(req.body?.adminNote || '').trim().slice(0, 200);
    entry.status = decision;
    entry.adminNote = adminNote;
    entry.reviewedAt = new Date().toISOString();
    if (entry.actorType === 'studio') {
      const sa = (db.studioAccounts || []).find((a) => a.studioId === entry.actorId);
      if (sa) { sa.studioVerified = decision === 'APPROVED_CREATOR' || decision === 'APPROVED_BLUE'; saveDB(); }
    } else {
      const u = (db.users || []).find((x) => x.userId === entry.actorId);
      if (u) {
        u.verified = decision === 'APPROVED_BLUE' || decision === 'APPROVED_CREATOR';
        u.blueMark = u.verified;
        u.inbox = Array.isArray(u.inbox) ? u.inbox : [];
        u.inbox.unshift({
          id: `bm-n-${Date.now()}`,
          title: u.verified ? 'Blue Mark အတည်ပြုပြီးပါပြီ' : 'Blue Mark လျှောက်လွှာ အကြောင်းပြန်ချက်',
          body: adminNote || (u.verified ? 'သင့်အကောင့်ကို Verified အဖြစ် အတည်ပြုလိုက်ပါသည်။' : 'လျှောက်လွှာအခြေအနေကို ပြန်လည်စစ်ဆေးပါ။'),
          url: '/profile.html', read: false, createdAt: new Date().toISOString(),
        });
        saveDB();
      }
    }
    saveState();
    res.json({ ok: true, entry });
  });

  app.post('/api/v46/admin/gifts/orders/:id/decision', requireAdmin, (req, res) => {
    const st = getState(), db = getDb() || {};
    const ord = st.giftOrders.find((o) => o.id === req.params.id);
    if (!ord) return res.status(404).json({ ok: false, error: 'Order not found' });
    const approve = req.body?.approve === true;
    if (ord.status !== 'PENDING') return res.status(400).json({ ok: false, error: `Already ${ord.status}` });
    ord.status = approve ? 'APPROVED' : 'REJECTED';
    ord.reviewedAt = new Date().toISOString();
    if (approve) {
      const evObj = {
        id: `gft-${Date.now()}-bank`, roomId: ord.roomId, senderId: ord.senderId, senderName: ord.senderName, senderAvatar: ord.senderAvatar,
        giftId: ord.giftId, giftName: ord.giftName, giftLabel: ord.giftLabel, amountMmk: ord.amountMmk, paymentMethod: 'bank',
        tier: ord.tier, color: ord.color, message: ord.message, createdAt: new Date().toISOString(),
      };
      st.giftLedger.unshift(evObj);
      const stAcc = (db.studioAccounts || []).find((a) => a.studioId === ord.ownerUserId);
      if (stAcc) { stAcc.giftEarningsMmk = Number(stAcc.giftEarningsMmk || 0) + Number(ord.amountMmk || 0); saveDB(); }
      io.to(`room:${ord.roomId}`).emit('live:room-gift', evObj);
      io.emit(`studio:room-gift:${ord.ownerUserId}`, evObj);
    }
    saveState();
    res.json({ ok: true, order: ord });
  });
}

module.exports = { loadState, getState, geoBlockMiddleware, checkSocketGeo, mountV46Routes };
