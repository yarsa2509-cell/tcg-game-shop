const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const OFFICIAL_DIR = path.join(IMG_DIR, 'official');
const MANIFEST_PATH = path.join(IMG_DIR, 'assets-manifest.json');

fs.mkdirSync(OFFICIAL_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
const WIKI_UA = 'TIVOGamingShop/16.7 (https://tcg-game-shop.onrender.com; official-asset-sync)';

const OFFICIAL_ITEMS = [
  // ---- 11 OFFICIAL GLOBAL GAME & DIGITAL STORE LOGOS ----
  { key: 'game-mlbb', fallback: 'game-mlbb.svg', label: 'Mobile Legends: Bang Bang', type: 'app', playId: 'com.mobile.legends', itunesId: '1160056295', itunesTerm: 'Mobile Legends Bang Bang', itunesCountry: 'sg', directUrls: ['https://play-lh.googleusercontent.com/r54MhnxIGsaUVTe2r39g8fW7fG1lA7cK1o_x-w3C5dP8mK_F3_H9g0bJ0z4N_6vQ=s512'] },
  { key: 'game-pubg', fallback: 'game-pubg.svg', label: 'PUBG Mobile', type: 'app', playId: 'com.tencent.ig', itunesId: '1330123889', itunesTerm: 'PUBG MOBILE' },
  { key: 'game-freefire', fallback: 'game-freefire.svg', label: 'Garena Free Fire', type: 'app', playId: 'com.dts.freefireth', itunesId: '1300146617', itunesTerm: 'Free Fire' },
  { key: 'game-hok', fallback: 'game-hok.svg', label: 'Honor of Kings', type: 'app', playId: 'com.levelinfinite.sgameGlobal', itunesTerm: 'Honor of Kings' },
  { key: 'game-genshin', fallback: 'game-genshin.svg', label: 'Genshin Impact', type: 'app', playId: 'com.miHoYo.GenshinImpact', itunesId: '1517783697', itunesTerm: 'Genshin Impact' },
  { key: 'game-codm', fallback: 'game-codm.svg', label: 'Call of Duty: Mobile', type: 'app', playId: 'com.activision.callofduty.shooter', itunesId: '1287282214', itunesTerm: 'Call of Duty Mobile' },
  { key: 'game-valorant', fallback: 'game-valorant.svg', label: 'Valorant', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Valorant_logo_-_pink_color_version.svg/512px-Valorant_logo_-_pink_color_version.svg.png'], playId: 'com.riotgames.mobile.leagueconnect' },
  { key: 'game-roblox', fallback: 'game-roblox.svg', label: 'Roblox', type: 'app', playId: 'com.roblox.client', itunesId: '431946152', itunesTerm: 'Roblox' },
  { key: 'game-steam', fallback: 'game-steam.svg', label: 'Steam Wallet', type: 'app', playId: 'com.valvesoftware.android.steam.community', itunesId: '495369748', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Steam_icon_logo.svg/512px-Steam_icon_logo.svg.png'] },
  { key: 'game-telegram', fallback: 'game-telegram.svg', label: 'Telegram Stars & Premium', type: 'app', playId: 'org.telegram.messenger', itunesId: '686449807', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Telegram_logo.svg/512px-Telegram_logo.svg.png'] },
  { key: 'game-gplay', fallback: 'game-gplay.svg', label: 'Google Play Gift Card', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Google_Play_2022_icon.svg/512px-Google_Play_2022_icon.svg.png', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Google_Play_Arrow_logo.svg/512px-Google_Play_Arrow_logo.svg.png'] },

  // ---- 8 OFFICIAL REGIONAL & GLOBAL PAYMENT LOGOS ----
  { key: 'bank-kbzpay', fallback: 'bank-kbzpay.svg', label: 'KBZPay', type: 'app', playId: 'com.kbzbank.kpaycustomer', itunesTerm: 'KBZPay', itunesCountry: 'mm' },
  { key: 'bank-wavepay', fallback: 'bank-wavepay.svg', label: 'WavePay', type: 'app', playId: 'mm.com.wavemoney.wavepay', itunesTerm: 'WavePay', itunesCountry: 'mm' },
  { key: 'bank-ayapay', fallback: 'bank-ayapay.svg', label: 'AYA Pay', type: 'app', playId: 'com.ayaplus.subscriber', itunesTerm: 'AYA PAY Wallet', itunesCountry: 'mm' },
  { key: 'bank-cbpay', fallback: 'bank-cbpay.svg', label: 'CB Pay', type: 'app', playId: 'com.cbbank.cbmbanking', itunesTerm: 'CB Pay', itunesCountry: 'mm' },
  { key: 'bank-uabpay', fallback: 'bank-uabpay.svg', label: 'uabpay', type: 'app', playId: 'com.uab.uabpay', itunesTerm: 'uabpay', itunesCountry: 'mm' },
  { key: 'bank-krungthai', fallback: 'bank-krungthai.svg', label: 'Krungthai NEXT', type: 'app', playId: 'ktbcs.netbank', itunesTerm: 'Krungthai NEXT', itunesCountry: 'th' },
  { key: 'bank-truemoney', fallback: 'bank-truemoney.svg', label: 'TrueMoney Wallet', type: 'app', playId: 'th.co.truemoney.wallet', itunesTerm: 'TrueMoney', itunesCountry: 'th' },
  { key: 'bank-visa', fallback: 'bank-visa.svg', label: 'Visa Card', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Visa_Inc._logo.svg/512px-Visa_Inc._logo.svg.png', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Visa_2021.svg/512px-Visa_2021.svg.png'] },

  // ---- 12 OFFICIAL TOP-UP CURRENCY & VOUCHER ICONS ----
  { key: 'item-dia', fallback: 'item-dia.svg', label: 'MLBB Diamonds', type: 'wiki', wikis: ['https://mobile-legends.fandom.com/api.php'], titles: ['Diamond', 'Diamonds', 'File:Diamond.png'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png'] },
  { key: 'item-pass', fallback: 'item-pass.svg', label: 'Weekly Diamond Pass', type: 'wiki', wikis: ['https://mobile-legends.fandom.com/api.php'], titles: ['Weekly_Diamond_Pass', 'File:Weekly_Diamond_Pass.png'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/Weekly_Diamond_Pass.png'] },
  { key: 'item-uc', fallback: 'item-uc.svg', label: 'PUBG Mobile UC', type: 'wiki', wikis: ['https://pubgmobile.fandom.com/api.php', 'https://pubg.fandom.com/api.php'], titles: ['Unknown_Cash', 'UC', 'G-Coin'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/PUBG/100x100/60_PUBG_UC.png'] },
  { key: 'item-ff-dia', fallback: 'item-dia.svg', label: 'Free Fire Diamonds', type: 'wiki', wikis: ['https://freefire.fandom.com/api.php', 'https://liquipedia.net/freefire/api.php'], titles: ['Diamonds', 'Diamond'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/FreeFire_diamonds.png'] },
  { key: 'item-hok-token', fallback: 'item-hok-token.svg', label: 'Honor of Kings Tokens', type: 'wiki', wikis: ['https://honor-of-kings.fandom.com/api.php'], titles: ['Tokens', 'Token'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/HonorOfKings/100x100/HOK_Tokens.png'] },
  { key: 'item-genshin-crystal', fallback: 'item-genshin-crystal.svg', label: 'Genesis Crystals', type: 'wiki', wikis: ['https://genshin-impact.fandom.com/api.php'], titles: ['Genesis_Crystal', 'Primogem'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/GENSHIN/100x100/Genesis_Crystal.png'] },
  { key: 'item-codm-cp', fallback: 'item-codm-cp.svg', label: 'COD Mobile CP', type: 'wiki', wikis: ['https://callofduty.fandom.com/api.php'], titles: ['COD_Points'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/CODM/100x100/CODM_CP.png'] },
  { key: 'item-valorant-vp', fallback: 'item-valorant-vp.svg', label: 'Valorant Points', type: 'wiki', wikis: ['https://valorant.fandom.com/api.php'], titles: ['VALORANT_Points'], directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/VALORANT/100x100/Valorant_Points.png'] },
  { key: 'item-robux', fallback: 'item-robux.svg', label: 'Roblox Robux', type: 'wiki', wikis: ['https://roblox.fandom.com/api.php'], titles: ['Robux'], directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Robux_2019_Logo_gold.svg/512px-Robux_2019_Logo_gold.svg.png'] },
  { key: 'item-steam', fallback: 'item-steam.svg', label: 'Steam Wallet', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Steam_icon_logo.svg/512px-Steam_icon_logo.svg.png'] },
  { key: 'item-tg-stars', fallback: 'item-tg-stars.svg', label: 'Telegram Stars', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Telegram_logo.svg/512px-Telegram_logo.svg.png'] },
  { key: 'item-gplay', fallback: 'item-gplay.svg', label: 'Google Play Card', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Google_Play_2022_icon.svg/512px-Google_Play_2022_icon.svg.png'] },

    // ---- 5 OFFICIAL SOCIAL MEDIA LOGOS ----
  { key: 'social-facebook', fallback: 'social-facebook.svg', label: 'Facebook Official', type: 'app', playId: 'com.facebook.katana', itunesId: '284882215', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/2023_Facebook_icon.svg/512px-2023_Facebook_icon.svg.png'] },
  { key: 'social-youtube', fallback: 'social-youtube.svg', label: 'YouTube Official', type: 'app', playId: 'com.google.android.youtube', itunesId: '544007664', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/YouTube_full-color_icon_%282017%29.svg/512px-YouTube_full-color_icon_%282017%29.svg.png'] },
  { key: 'social-tiktok', fallback: 'social-tiktok.svg', label: 'TikTok Official', type: 'app', playId: 'com.zhiliaoapp.musically', itunesId: '835599320' },
  { key: 'social-telegram', fallback: 'social-telegram.svg', label: 'Telegram Official', type: 'app', playId: 'org.telegram.messenger', itunesId: '686449807', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Telegram_logo.svg/512px-Telegram_logo.svg.png'] },
  { key: 'social-messenger', fallback: 'social-messenger.svg', label: 'Messenger Official', type: 'app', playId: 'com.facebook.orca', itunesId: '454638411' },

  // ---- 18 OFFICIAL MLBB HERO PORTRAITS (WAGER ARENA) ----
  ...[
    ['chou', 'Chou'], ['gusion', 'Gusion'], ['fanny', 'Fanny'], ['ling', 'Ling'],
    ['lancelot', 'Lancelot'], ['hayabusa', 'Hayabusa'], ['beatrix', 'Beatrix'], ['wanwan', 'Wanwan'],
    ['kagura', 'Kagura'], ['paquito', 'Paquito'], ['yuzhong', 'Yu Zhong'], ['benedetta', 'Benedetta'],
    ['julian', 'Julian'], ['harith', 'Harith'], ['suyou', 'Suyou'], ['lukas', 'Lukas'],
    ['franco', 'Franco'], ['miya', 'Miya'],
  ].map(([k, title]) => ({
    key: `hero-${k}`,
    fallback: `hero-${k}.svg`,
    label: `MLBB ${title}`,
    type: 'wiki',
    wikis: ['https://mobile-legends.fandom.com/api.php', 'https://liquipedia.net/mobilelegends/api.php'],
    titles: [`File:Hero${title.replace(/\s+/g, '')}-icon.png`, `File:${title.replace(/\s+/g, '_')}_icon.png`, `File:${title.replace(/\s+/g, '_')}.png`, title, title.replace(/\s+/g, '_')],
  })),

  // ---- 8 OFFICIAL PUBG MOBILE WEAPONS & MAPS (WAGER ARENA) ----
  ...[
    ['m416', ['M416']], ['awm', ['AWM']], ['akm', ['AKM']], ['m24', ['M24']],
    ['ump45', ['UMP45', 'UMP9']], ['dbs', ['DBS']],
    ['warehouse', ['Warehouse', 'Team_Deathmatch']], ['erangel', ['Erangel']],
  ].map(([k, titles]) => ({
    key: `pubg-${k}`,
    fallback: `pubg-${k}.svg`,
    label: `PUBG ${titles[0]}`,
    type: 'wiki',
    wikis: ['https://pubgmobile.fandom.com/api.php', 'https://pubg.fandom.com/api.php'],
    titles,
  })),

  // ---- 6 OFFICIAL FREE FIRE CHARACTERS & WEAPONS (WAGER ARENA) ----
  ...[
    ['alok', ['Alok']], ['tatsuya', ['Tatsuya']], ['kelly', ['Kelly']],
    ['m1887', ['M1887']], ['deagle', ['Desert_Eagle']], ['cs', ['Clash_Squad']],
  ].map(([k, titles]) => ({
    key: `ff-${k}`,
    fallback: `ff-${k}.svg`,
    label: `Free Fire ${titles[0]}`,
    type: 'wiki',
    wikis: ['https://freefire.fandom.com/api.php'],
    titles,
  })),
];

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
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timer);
  }
}

async function downloadImageToOfficial(url, key) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { 'User-Agent': url.includes('wikimedia.org') || url.includes('liquipedia.net') ? WIKI_UA : UA, Accept: 'image/png,image/webp,image/jpeg,image/*;q=0.9,*/*;q=0.1' },
    }, 12000);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 400) return null;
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
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } }, 12000);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 400) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } catch (_) { return false; }
}

async function fetchGooglePlayIconUrl(playId) {
  if (!playId) return null;
  try {
    const res = await fetchWithTimeout(`https://play.google.com/store/apps/details?id=${encodeURIComponent(playId)}&hl=en&gl=US`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' },
    }, 10000);
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    if (!m || !m[1]) return null;
    let imgUrl = m[1].replace(/&amp;/g, '&');
    if (imgUrl.includes('play-lh.googleusercontent.com')) {
      imgUrl = imgUrl.replace(/=[sw]\d+[^"'\s]*/i, '=s512');
      if (!imgUrl.includes('=s512')) imgUrl += '=s512';
    }
    return imgUrl;
  } catch (_) { return null; }
}

async function fetchItunesIconUrl(item) {
  try {
    let url = '';
    const urls = [];
    if (item.itunesId) {
      urls.push(`https://itunes.apple.com/lookup?id=${encodeURIComponent(item.itunesId)}&country=${encodeURIComponent(item.itunesCountry || 'sg')}`);
      urls.push(`https://itunes.apple.com/lookup?id=${encodeURIComponent(item.itunesId)}&country=us`);
    }
    if (item.itunesTerm) {
      const cc = item.itunesCountry ? `&country=${encodeURIComponent(item.itunesCountry)}` : '&country=sg';
      urls.push(`https://itunes.apple.com/search?term=${encodeURIComponent(item.itunesTerm)}&entity=software&limit=3${cc}`);
    }
    for (const u of urls) {
      try {
        const res = await fetchWithTimeout(u, { headers: { 'User-Agent': UA } }, 9000);
        if (!res.ok) continue;
        const json = await res.json();
        const hit = (json.results || [])[0];
        const art = hit?.artworkUrl512 || hit?.artworkUrl100?.replace('100x100bb', '512x512bb');
        if (art) return art;
      } catch (_) {}
    }
    return null;
  } catch (_) { return null; }
}

async function fetchWikiImageUrl(wikiApi, titles) {
  for (const title of (titles || [])) {
    try {
      const isFile = title.startsWith('File:');
      const apiUrl = isFile
        ? `${wikiApi}?action=query&titles=${encodeURIComponent(title)}&prop=imageinfo&iiprop=url&format=json`
        : `${wikiApi}?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pithumbsize=320&redirects=1&format=json`;
      const res = await fetchWithTimeout(apiUrl, { headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' } }, 10000);
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      for (const p of pages) {
        const u = isFile ? p?.imageinfo?.[0]?.url : (p?.thumbnail?.source || p?.original?.source);
        if (u && !u.includes('Placeholder') && !u.endsWith('.svg')) return u;
      }
    } catch (_) {}
  }
  return null;
}

async function resolveAndDownloadItem(item) {
  if (item.type === 'app') {
    const gpUrl = await fetchGooglePlayIconUrl(item.playId);
    if (gpUrl) {
      const saved = await downloadImageToOfficial(gpUrl, item.key);
      if (saved) return { urlPath: saved, source: 'Google Play Official CDN', status: 'official_real' };
    }
    const itUrl = await fetchItunesIconUrl(item);
    if (itUrl) {
      const saved = await downloadImageToOfficial(itUrl, item.key);
      if (saved) return { urlPath: saved, source: 'App Store Official CDN', status: 'official_real' };
    }
  }
  if (item.type === 'wiki') {
    for (const wiki of (item.wikis || [])) {
      const wUrl = await fetchWikiImageUrl(wiki, item.titles);
      if (wUrl) {
        const saved = await downloadImageToOfficial(wUrl, item.key);
        if (saved) return { urlPath: saved, source: wiki.includes('liquipedia') ? 'Liquipedia Official' : 'Game Wiki Official CDN', status: 'official_real' };
      }
    }
  }
  for (const u of (item.directUrls || [])) {
    const saved = await downloadImageToOfficial(u, item.key);
    if (saved) return { urlPath: saved, source: 'Official Direct CDN', status: 'official_real' };
  }
  for (const ext of ['.png', '.webp', '.jpg']) {
    if (fs.existsSync(path.join(OFFICIAL_DIR, `${item.key}${ext}`))) {
      return { urlPath: `/assets/images/official/${item.key}${ext}`, source: 'Cached Official Asset', status: 'official_real' };
    }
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
    let urlPath = `/assets/images/${d.fallback}`;
    let status = 'fallback';
    for (const ext of ['.png', '.webp', '.jpg']) {
      if (fs.existsSync(path.join(OFFICIAL_DIR, `${d.key}${ext}`))) {
        urlPath = `/assets/images/official/${d.key}${ext}`;
        status = 'official_real';
        break;
      }
    }
    items[d.key] = { key: d.key, label: d.label, urlPath, status };
  });
  return { version: 167, syncedCount: Object.values(items).filter((x) => x.status === 'official_real').length, totalCount: OFFICIAL_ITEMS.length, items };
}

function saveManifest(m) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8');
}

async function syncAllOfficialAssets() {
  const m = loadManifest();
  const items = { ...(m.items || {}) };
  let syncedCount = 0;
  const batchSize = 6;
  for (let i = 0; i < OFFICIAL_ITEMS.length; i += batchSize) {
    const slice = OFFICIAL_ITEMS.slice(i, i + batchSize);
    const results = await Promise.all(slice.map(async (item) => ({ item, res: await resolveAndDownloadItem(item) })));
    results.forEach(({ item, res }) => {
      items[item.key] = { key: item.key, label: item.label, ...res };
      if (res.status === 'official_real') {
        syncedCount += 1;
        console.log(`[TIVO Official Assets] OK -> ${res.urlPath} (${res.source})`);
      } else {
        console.log(`[TIVO Official Assets] FALLBACK -> ${item.key} (${item.fallback})`);
      }
    });
  }
  const nextManifest = { version: Date.now(), syncedCount, totalCount: OFFICIAL_ITEMS.length, updatedAt: new Date().toISOString(), items };
  saveManifest(nextManifest);
  console.log(`[TIVO Official Assets] Complete: ${syncedCount}/${OFFICIAL_ITEMS.length} authentic official assets synced.`);
  return { ok: true, syncedCount, totalCount: OFFICIAL_ITEMS.length, version: nextManifest.version };
}

if (require.main === module) {
  syncAllOfficialAssets().catch((err) => console.error('[TIVO Official Assets] Sync warning:', err.message));
}

module.exports = { OFFICIAL_ITEMS, loadManifest, saveManifest, downloadImageToFile, syncAllOfficialAssets };
