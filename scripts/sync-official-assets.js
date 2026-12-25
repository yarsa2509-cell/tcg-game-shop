const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const OFFICIAL_DIR = path.join(IMG_DIR, 'official');
const MANIFEST_PATH = path.join(IMG_DIR, 'assets-manifest.json');

fs.mkdirSync(OFFICIAL_DIR, { recursive: true });

const FORCE_SYNC = process.argv.includes('--force');
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
const WIKI_UA = 'TIVOGamingShop/15.1 (https://tcg-game-shop.onrender.com; contact@tivogaming.shop) NodeFetch/18';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const APP_ITEMS = [
  { key: 'game-mlbb', fallback: 'game-mlbb.svg', label: 'Mobile Legends: Bang Bang', playId: 'com.mobile.legends', playCountries: ['SG', 'TH', 'MY', 'ID'], itunesId: '1160056295', itunesCountries: ['sg', 'th', 'my', 'mm'], itunesTerm: 'Mobile Legends Bang Bang', domain: 'm.mobilelegends.com' },
  { key: 'game-pubg', fallback: 'game-pubg.svg', label: 'PUBG Mobile', playId: 'com.tencent.ig', playCountries: ['US', 'SG'], itunesId: '1330123889', itunesCountries: ['us', 'sg'], domain: 'pubgmobile.com' },
  { key: 'game-freefire', fallback: 'game-freefire.svg', label: 'Garena Free Fire', playId: 'com.dts.freefireth', playCountries: ['SG', 'TH', 'US'], itunesId: '1300146617', itunesCountries: ['sg', 'th'], domain: 'ff.garena.com' },
  { key: 'game-hok', fallback: 'game-hok.svg', label: 'Honor of Kings', playId: 'com.levelinfinite.sgameGlobal', playCountries: ['US', 'SG'], itunesTerm: 'Honor of Kings', itunesCountries: ['sg', 'us'], domain: 'honorofkings.com' },
  { key: 'game-genshin', fallback: 'game-genshin.svg', label: 'Genshin Impact', playId: 'com.miHoYo.GenshinImpact', playCountries: ['US', 'SG'], itunesId: '1517783697', itunesCountries: ['us', 'sg'], domain: 'genshin.hoyoverse.com' },
  { key: 'game-codm', fallback: 'game-codm.svg', label: 'Call of Duty: Mobile', playId: 'com.activision.callofduty.shooter', playCountries: ['US', 'SG'], itunesId: '1287282214', itunesCountries: ['us', 'sg'], domain: 'callofduty.com' },
  { key: 'game-valorant', fallback: 'game-valorant.svg', label: 'Valorant', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Valorant_logo_-_pink_color_version.svg/512px-Valorant_logo_-_pink_color_version.svg.png'], playId: 'com.riotgames.mobile.leagueconnect', playCountries: ['US', 'SG'], itunesId: '1077150310', itunesCountries: ['us', 'sg'], domain: 'playvalorant.com' },
  { key: 'game-roblox', fallback: 'game-roblox.svg', label: 'Roblox', playId: 'com.roblox.client', playCountries: ['US', 'SG'], itunesId: '431946152', itunesCountries: ['us'], domain: 'roblox.com' },
  { key: 'game-steam', fallback: 'game-steam.svg', label: 'Steam Wallet', playId: 'com.valvesoftware.android.steam.community', playCountries: ['US', 'SG'], itunesId: '495369748', itunesCountries: ['us'], domain: 'store.steampowered.com' },
  { key: 'game-telegram', fallback: 'game-telegram.svg', label: 'Telegram Stars & Premium', playId: 'org.telegram.messenger', playCountries: ['US', 'SG'], itunesId: '686449807', itunesCountries: ['us'], domain: 'telegram.org' },
  { key: 'game-gplay', fallback: 'game-gplay.svg', label: 'Google Play Gift Card', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Google_Play_2022_icon.svg/512px-Google_Play_2022_icon.svg.png'], playId: 'com.google.android.play.games', playCountries: ['US', 'SG'], domain: 'play.google.com' },

  { key: 'bank-kbzpay', fallback: 'bank-kbzpay.svg', label: 'KBZPay', playId: 'com.kbzbank.kpaycustomer', playCountries: ['MM', 'SG', 'US'], itunesTerm: 'KBZPay', itunesCountries: ['mm', 'sg'], domain: 'kbzpay.com' },
  { key: 'bank-wavepay', fallback: 'bank-wavepay.svg', label: 'WavePay', playId: 'mm.com.wavemoney.wavepay', playCountries: ['MM', 'SG', 'US'], itunesTerm: 'WavePay', itunesCountries: ['mm', 'sg'], domain: 'wavemoney.com.mm' },
  { key: 'bank-ayapay', fallback: 'bank-ayapay.svg', label: 'AYA Pay', playId: 'com.ayaplus.subscriber', playCountries: ['MM', 'SG', 'US'], itunesTerm: 'AYA PAY Wallet', itunesCountries: ['mm', 'sg'], domain: 'ayapay.com' },
  { key: 'bank-cbpay', fallback: 'bank-cbpay.svg', label: 'CB Pay', playId: 'com.cbbank.cbmbanking', playCountries: ['MM', 'SG', 'US'], itunesTerm: 'CB Pay', itunesCountries: ['mm', 'sg'], domain: 'cbbank.com.mm' },
  { key: 'bank-uabpay', fallback: 'bank-uabpay.svg', label: 'uabpay', playId: 'com.uab.uabpay', playCountries: ['MM', 'SG'], itunesTerm: 'uabpay', itunesCountries: ['mm', 'sg'], domain: 'uab.com.mm' },
  { key: 'bank-krungthai', fallback: 'bank-krungthai.svg', label: 'Krungthai NEXT', playId: 'ktbcs.netbank', playCountries: ['TH', 'US'], itunesTerm: 'Krungthai NEXT', itunesCountries: ['th'], domain: 'krungthai.com' },
  { key: 'bank-truemoney', fallback: 'bank-truemoney.svg', label: 'TrueMoney Wallet', playId: 'th.co.truemoney.wallet', playCountries: ['TH', 'US'], itunesTerm: 'TrueMoney', itunesCountries: ['th'], domain: 'truemoney.com' },
  { key: 'bank-visa', fallback: 'bank-visa.svg', label: 'Visa Card', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Visa_Inc._logo.svg/512px-Visa_Inc._logo.svg.png', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Visa_2021.svg/512px-Visa_2021.svg.png'], domain: 'visa.com' },
];

const CURRENCY_ITEMS = [
  { key: 'item-dia', fallback: 'item-dia.svg', label: 'MLBB Diamonds', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png', 'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/500orless_MLBB_Diamonds.png'] },
  { key: 'item-pass', fallback: 'item-pass.svg', label: 'Weekly Diamond Pass', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/MLBB_Weekly_Diamond_Pass.png', 'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/Weekly_Diamond_Pass.png'], reuseKey: 'item-dia' },
  { key: 'item-uc', fallback: 'item-uc.svg', label: 'PUBG Mobile UC', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/PUBG/100x100/60_UC.png', 'https://cdn1.codashop.com/S/content/common/images/denom-image/PUBGM/100x100/60_UC.png'], reuseKey: 'game-pubg' },
  { key: 'item-ff-dia', fallback: 'item-dia.svg', label: 'Free Fire Diamonds', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/FreeFire_diamonds.png'], reuseKey: 'item-dia' },
  { key: 'item-hok-token', fallback: 'item-hok-token.svg', label: 'Honor of Kings Tokens', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/HOK/100x100/HOK_Tokens.png'], reuseKey: 'game-hok' },
  { key: 'item-genshin-crystal', fallback: 'item-genshin-crystal.svg', label: 'Genesis Crystals', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/GENSHIN/100x100/Genesis_Crystal.png'], reuseKey: 'game-genshin' },
  { key: 'item-codm-cp', fallback: 'item-codm-cp.svg', label: 'COD Mobile CP', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/CODM/100x100/CODM_CP.png'], reuseKey: 'game-codm' },
  { key: 'item-valorant-vp', fallback: 'item-valorant-vp.svg', label: 'Valorant Points', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/VALORANT/100x100/Valorant_Points.png'], reuseKey: 'game-valorant' },
  { key: 'item-robux', fallback: 'item-robux.svg', label: 'Roblox Robux', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Robux_2019_Logo_gold.svg/512px-Robux_2019_Logo_gold.svg.png'], reuseKey: 'game-roblox' },
  { key: 'item-steam', fallback: 'item-steam.svg', label: 'Steam Wallet', reuseKey: 'game-steam' },
  { key: 'item-tg-stars', fallback: 'item-tg-stars.svg', label: 'Telegram Stars', reuseKey: 'game-telegram' },
  { key: 'item-gplay', fallback: 'item-gplay.svg', label: 'Google Play Card', reuseKey: 'game-gplay' },
];

const MLBB_HEROES = [
  ['hero-chou', 'Chou'], ['hero-gusion', 'Gusion'], ['hero-fanny', 'Fanny'], ['hero-ling', 'Ling'],
  ['hero-lancelot', 'Lancelot'], ['hero-hayabusa', 'Hayabusa'], ['hero-beatrix', 'Beatrix'], ['hero-wanwan', 'Wanwan'],
  ['hero-kagura', 'Kagura'], ['hero-paquito', 'Paquito'], ['hero-yuzhong', 'Yu Zhong'], ['hero-benedetta', 'Benedetta'],
  ['hero-julian', 'Julian'], ['hero-harith', 'Harith'], ['hero-suyou', 'Suyou'], ['hero-lukas', 'Lukas'],
  ['hero-franco', 'Franco'], ['hero-miya', 'Miya'],
];

const PUBG_ITEMS = [
  ['pubg-m416', 'M416'], ['pubg-awm', 'AWM'], ['pubg-akm', 'AKM'], ['pubg-m24', 'M24'],
  ['pubg-ump45', 'UMP45'], ['pubg-dbs', 'DBS'], ['pubg-warehouse', 'Warehouse'], ['pubg-erangel', 'Erangel'],
];

const FF_ITEMS = [
  ['ff-alok', 'Alok'], ['ff-tatsuya', 'Tatsuya'], ['ff-kelly', 'Kelly'],
  ['ff-m1887', 'M1887'], ['ff-deagle', 'Desert Eagle'], ['ff-cs', 'Clash Squad'],
];

const OFFICIAL_ITEMS = [
  ...APP_ITEMS,
  ...CURRENCY_ITEMS,
  ...MLBB_HEROES.map(([key, title]) => ({ key, fallback: `${key}.svg`, label: `MLBB ${title}` })),
  ...PUBG_ITEMS.map(([key, title]) => ({ key, fallback: `${key}.svg`, label: `PUBG ${title}` })),
  ...FF_ITEMS.map(([key, title]) => ({ key, fallback: `${key}.svg`, label: `Free Fire ${title}` })),
];

function findCachedOfficial(key) {
  for (const ext of ['.png', '.webp', '.jpg', '.gif']) {
    if (fs.existsSync(path.join(OFFICIAL_DIR, `${key}${ext}`))) return `/assets/images/official/${key}${ext}`;
  }
  return null;
}

function detectExt(buf, contentType = '') {
  const ct = String(contentType || '').toLowerCase();
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return '.png';
  if (buf[0] === 0xFF && buf[1] === 0xD8) return '.jpg';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf.slice(8, 12).toString('ascii') === 'WEBP') return '.webp';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return '.gif';
  if (ct.includes('png')) return '.png';
  if (ct.includes('webp')) return '.webp';
  if (ct.includes('jpeg') || ct.includes('jpg')) return '.jpg';
  return null;
}

async function fetchWithTimeout(url, opts = {}, ms = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctrl.signal, redirect: 'follow' }); }
  finally { clearTimeout(timer); }
}

async function downloadImageToOfficial(url, key) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const isWikiOrCommons = /wikimedia\.org|wikipedia\.org|liquipedia\.net|wiki\.gg/i.test(url);
    const res = await fetchWithTimeout(url, {
      headers: { 'User-Agent': isWikiOrCommons ? WIKI_UA : BROWSER_UA, Accept: 'image/png,image/webp,image/jpeg,image/*;q=0.9,*/*;q=0.1' },
    }, 12000);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 300) return null;
    const ext = detectExt(buf, res.headers.get('content-type'));
    if (!ext) return null;
    ['.png', '.jpg', '.webp', '.gif'].forEach((e) => {
      const p = path.join(OFFICIAL_DIR, `${key}${e}`);
      if (e !== ext && fs.existsSync(p)) { try { fs.unlinkSync(p); } catch (_) {} }
    });
    const fileName = `${key}${ext}`;
    fs.writeFileSync(path.join(OFFICIAL_DIR, fileName), buf);
    return `/assets/images/official/${fileName}`;
  } catch (_) { return null; }
}

async function downloadImageToFile(url, dest) {
  try {
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BROWSER_UA } }, 12000);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 300) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } catch (_) { return false; }
}

async function fetchGooglePlayIconUrl(playId, countries = ['US', 'SG']) {
  if (!playId) return null;
  for (const gl of countries) {
    try {
      const res = await fetchWithTimeout(`https://play.google.com/store/apps/details?id=${encodeURIComponent(playId)}&hl=en&gl=${gl}`, {
        headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.9' },
      }, 9000);
      if (!res.ok) continue;
      const html = await res.text();
      const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (!m || !m[1]) continue;
      let imgUrl = m[1].replace(/&amp;/g, '&');
      if (imgUrl.includes('play-lh.googleusercontent.com')) {
        imgUrl = imgUrl.replace(/=[sw]\d+[^"'\s]*/i, '=s512');
        if (!imgUrl.includes('=s512')) imgUrl += '=s512';
      }
      return imgUrl;
    } catch (_) {}
  }
  return null;
}

async function fetchItunesIconUrl(item) {
  const countries = item.itunesCountries || ['us', 'sg'];
  for (const cc of countries) {
    try {
      let url = '';
      if (item.itunesId) url = `https://itunes.apple.com/lookup?id=${encodeURIComponent(item.itunesId)}&country=${cc}`;
      else if (item.itunesTerm) url = `https://itunes.apple.com/search?term=${encodeURIComponent(item.itunesTerm)}&entity=software&limit=3&country=${cc}`;
      else return null;
      const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BROWSER_UA } }, 8000);
      if (!res.ok) continue;
      const json = await res.json();
      const hit = (json.results || [])[0];
      const art = hit?.artworkUrl512 || hit?.artworkUrl100?.replace('100x100bb', '512x512bb');
      if (art) return art;
    } catch (_) {}
  }
  return null;
}

async function batchWikiThumbnails(apiEndpoint, pairs) {
  const out = {};
  if (!pairs.length) return out;
  const titleToKey = {};
  pairs.forEach(([k, t]) => {
    titleToKey[t.toLowerCase()] = k;
    titleToKey[t.replace(/\s+/g, '_').toLowerCase()] = k;
  });
  const joined = pairs.map(([, t]) => t.replace(/\s+/g, '_')).join('|');
  try {
    const url = `${apiEndpoint}?action=query&titles=${encodeURIComponent(joined)}&prop=pageimages&piprop=thumbnail|original&pithumbsize=280&redirects=1&format=json`;
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' } }, 12000);
    if (!res.ok) return out;
    const data = await res.json();
    const normMap = {};
    (data?.query?.normalized || []).forEach((n) => { normMap[n.to.toLowerCase()] = n.from.toLowerCase(); });
    (data?.query?.redirects || []).forEach((r) => {
      const orig = normMap[r.from.toLowerCase()] || r.from.toLowerCase();
      normMap[r.to.toLowerCase()] = orig;
    });
    for (const p of Object.values(data?.query?.pages || {})) {
      const img = p?.thumbnail?.source || p?.original?.source;
      if (!img || img.endsWith('.svg') || /placeholder/i.test(img)) continue;
      const low = String(p.title || '').toLowerCase();
      const k = titleToKey[low] || titleToKey[normMap[low]];
      if (k && !out[k]) out[k] = img;
    }
  } catch (_) {}
  return out;
}

async function resolveAppItem(item) {
  if (!FORCE_SYNC) {
    const cached = findCachedOfficial(item.key);
    if (cached) return { urlPath: cached, source: 'Cached Official Asset', status: 'official_real' };
  }
  for (const u of (item.directUrls || [])) {
    const saved = await downloadImageToOfficial(u, item.key);
    if (saved) return { urlPath: saved, source: 'Official Brand CDN', status: 'official_real' };
  }
  const gpUrl = await fetchGooglePlayIconUrl(item.playId, item.playCountries || ['US', 'SG']);
  if (gpUrl) {
    const saved = await downloadImageToOfficial(gpUrl, item.key);
    if (saved) return { urlPath: saved, source: 'Google Play Official CDN', status: 'official_real' };
  }
  const itUrl = await fetchItunesIconUrl(item);
  if (itUrl) {
    const saved = await downloadImageToOfficial(itUrl, item.key);
    if (saved) return { urlPath: saved, source: 'App Store Official CDN', status: 'official_real' };
  }
  if (item.domain) {
    const saved = await downloadImageToOfficial(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(item.domain)}&sz=256`, item.key);
    if (saved) return { urlPath: saved, source: 'Official Domain Brand Icon', status: 'official_real' };
  }
  return { urlPath: `/assets/images/${item.fallback}`, source: 'Local Fallback', status: 'fallback' };
}

function loadManifest() {
  try {
    if (fs.existsSync(MANIFEST_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
      if (parsed && parsed.items) return parsed;
    }
  } catch (_) {}
  const items = {};
  OFFICIAL_ITEMS.forEach((d) => {
    const cached = findCachedOfficial(d.key);
    items[d.key] = { key: d.key, label: d.label, urlPath: cached || `/assets/images/${d.fallback}`, status: cached ? 'official_real' : 'fallback' };
  });
  return { version: 151, syncedCount: Object.values(items).filter((x) => x.status === 'official_real').length, totalCount: OFFICIAL_ITEMS.length, items };
}

function saveManifest(m) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8');
}

async function syncAllOfficialAssets() {
  const m = loadManifest();
  const items = { ...(m.items || {}) };

  for (let i = 0; i < APP_ITEMS.length; i += 5) {
    const slice = APP_ITEMS.slice(i, i + 5);
    const results = await Promise.all(slice.map(async (item) => ({ item, res: await resolveAppItem(item) })));
    results.forEach(({ item, res }) => {
      items[item.key] = { key: item.key, label: item.label, ...res };
      console.log(`[TIVO Official Assets] ${res.status === 'official_real' ? 'OK' : 'FALLBACK'} -> ${res.urlPath} (${res.source})`);
    });
  }

  for (const item of CURRENCY_ITEMS) {
    let res = null;
    if (!FORCE_SYNC) {
      const cached = findCachedOfficial(item.key);
      if (cached) res = { urlPath: cached, source: 'Cached Official Asset', status: 'official_real' };
    }
    if (!res) {
      for (const u of (item.directUrls || [])) {
        const saved = await downloadImageToOfficial(u, item.key);
        if (saved) { res = { urlPath: saved, source: 'Official Direct CDN', status: 'official_real' }; break; }
      }
    }
    if (!res && item.reuseKey && items[item.reuseKey]?.status === 'official_real') {
      res = { urlPath: items[item.reuseKey].urlPath, source: `Official Brand (${item.reuseKey})`, status: 'official_real' };
    }
    if (!res) res = { urlPath: `/assets/images/${item.fallback}`, source: 'Local Fallback', status: 'fallback' };
    items[item.key] = { key: item.key, label: item.label, ...res };
    console.log(`[TIVO Official Assets] ${res.status === 'official_real' ? 'OK' : 'FALLBACK'} -> ${res.urlPath} (${res.source})`);
  }

  const wikiGroups = [
    { pairs: MLBB_HEROES, endpoints: ['https://liquipedia.net/mobilelegends/api.php'], tag: 'Liquipedia MLBB Official' },
    { pairs: PUBG_ITEMS, endpoints: ['https://pubg.wiki.gg/api.php', 'https://liquipedia.net/pubg/api.php', 'https://liquipedia.net/pubgmobile/api.php'], tag: 'PUBG Official Wiki' },
    { pairs: FF_ITEMS, endpoints: ['https://liquipedia.net/freefire/api.php'], tag: 'Liquipedia Free Fire Official' },
  ];

  for (const grp of wikiGroups) {
    const missingPairs = grp.pairs.filter(([key]) => FORCE_SYNC || !findCachedOfficial(key));
    const urlMap = {};
    if (missingPairs.length) {
      for (const ep of grp.endpoints) {
        const stillNeed = missingPairs.filter(([k]) => !urlMap[k]);
        if (!stillNeed.length) break;
        Object.assign(urlMap, await batchWikiThumbnails(ep, stillNeed));
        await sleep(800);
      }
    }
    for (const [key, title] of grp.pairs) {
      let res = null;
      if (!FORCE_SYNC) {
        const cached = findCachedOfficial(key);
        if (cached) res = { urlPath: cached, source: 'Cached Official Asset', status: 'official_real' };
      }
      if (!res && urlMap[key]) {
        const saved = await downloadImageToOfficial(urlMap[key], key);
        if (saved) res = { urlPath: saved, source: grp.tag, status: 'official_real' };
        await sleep(450);
      }
      if (!res) res = { urlPath: `/assets/images/${key}.svg`, source: 'Local Fallback', status: 'fallback' };
      items[key] = { key, label: title, ...res };
      console.log(`[TIVO Official Assets] ${res.status === 'official_real' ? 'OK' : 'FALLBACK'} -> ${res.urlPath} (${res.source})`);
    }
  }

  const syncedCount = Object.values(items).filter((x) => x.status === 'official_real').length;
  const nextManifest = { version: Date.now(), syncedCount, totalCount: OFFICIAL_ITEMS.length, updatedAt: new Date().toISOString(), items };
  saveManifest(nextManifest);
  console.log(`[TIVO Official Assets] Complete: ${syncedCount}/${OFFICIAL_ITEMS.length} authentic official assets synced.`);
  return { ok: true, syncedCount, totalCount: OFFICIAL_ITEMS.length, version: nextManifest.version };
}

if (require.main === module) {
  syncAllOfficialAssets().catch((err) => console.error('[TIVO Official Assets] Sync warning:', err.message));
}

module.exports = { OFFICIAL_ITEMS, loadManifest, saveManifest, downloadImageToFile, syncAllOfficialAssets };
