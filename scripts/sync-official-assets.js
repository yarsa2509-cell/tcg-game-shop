const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const OFFICIAL_DIR = path.join(IMG_DIR, 'official');
const MANIFEST_PATH = path.join(IMG_DIR, 'assets-manifest.json');

fs.mkdirSync(OFFICIAL_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
const WIKI_UA = 'TIVOGamingShop/16.8 (https://tcg-game-shop.onrender.com; official-asset-sync)';

const OFFICIAL_ITEMS = [
  // ---- 11 OFFICIAL GLOBAL GAME & DIGITAL STORE LOGOS ----
  { key: 'game-mlbb', fallback: 'game-mlbb.svg', label: 'Mobile Legends: Bang Bang', type: 'app', playId: 'com.mobile.legends', itunesId: '1160056295', itunesTerm: 'Mobile Legends Bang Bang', itunesCountry: 'sg' },
  { key: 'game-pubg', fallback: 'game-pubg.svg', label: 'PUBG Mobile', type: 'app', playId: 'com.tencent.ig', itunesId: '1330123889', itunesTerm: 'PUBG MOBILE' },
  { key: 'game-freefire', fallback: 'game-freefire.svg', label: 'Garena Free Fire', type: 'app', playId: 'com.dts.freefireth', itunesId: '1300146617', itunesTerm: 'Free Fire' },
  { key: 'game-hok', fallback: 'game-hok.svg', label: 'Honor of Kings', type: 'app', playId: 'com.levelinfinite.sgameGlobal', itunesTerm: 'Honor of Kings' },
  { key: 'game-genshin', fallback: 'game-genshin.svg', label: 'Genshin Impact', type: 'app', playId: 'com.miHoYo.GenshinImpact', itunesId: '1517783697', itunesTerm: 'Genshin Impact' },
  { key: 'game-codm', fallback: 'game-codm.svg', label: 'Call of Duty: Mobile', type: 'app', playId: 'com.activision.callofduty.shooter', itunesId: '1287282214', itunesTerm: 'Call of Duty Mobile' },
  { key: 'game-valorant', fallback: 'game-valorant.svg', label: 'Valorant', type: 'app', playId: 'com.riotgames.mobile.leagueconnect', itunesId: '1077150310', itunesTerm: 'Riot Mobile', directUrls: ['https://www.google.com/s2/favicons?domain=playvalorant.com&sz=256', 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Valorant_logo_-_pink_color_version.svg/512px-Valorant_logo_-_pink_color_version.svg.png'] },
  { key: 'game-roblox', fallback: 'game-roblox.svg', label: 'Roblox', type: 'app', playId: 'com.roblox.client', itunesId: '431946152', itunesTerm: 'Roblox' },
  { key: 'game-steam', fallback: 'game-steam.svg', label: 'Steam Wallet', type: 'app', playId: 'com.valvesoftware.android.steam.community', itunesId: '495369748', itunesTerm: 'Steam Mobile', directUrls: ['https://www.google.com/s2/favicons?domain=store.steampowered.com&sz=256', 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Steam_icon_logo.svg/512px-Steam_icon_logo.svg.png'] },
  { key: 'game-telegram', fallback: 'game-telegram.svg', label: 'Telegram Stars & Premium', type: 'app', playId: 'org.telegram.messenger', itunesId: '686449807', itunesTerm: 'Telegram Messenger', directUrls: ['https://telegram.org/img/t_logo_2x.png', 'https://telegram.org/img/t_logo.png', 'https://www.google.com/s2/favicons?domain=telegram.org&sz=256'] },
  { key: 'game-gplay', fallback: 'game-gplay.svg', label: 'Google Play Gift Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=play.google.com&sz=256', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Google_Play_2022_icon.svg/512px-Google_Play_2022_icon.svg.png'] },

  // ---- 8 OFFICIAL REGIONAL & GLOBAL PAYMENT LOGOS ----
  { key: 'bank-kbzpay', fallback: 'bank-kbzpay.svg', label: 'KBZPay', type: 'app', playId: 'com.kbzbank.kpaycustomer', itunesTerm: 'KBZPay', itunesCountry: 'mm' },
  { key: 'bank-wavepay', fallback: 'bank-wavepay.svg', label: 'WavePay', type: 'app', playId: 'mm.com.wavemoney.wavepay', itunesTerm: 'WavePay', itunesCountry: 'mm' },
  { key: 'bank-ayapay', fallback: 'bank-ayapay.svg', label: 'AYA Pay', type: 'app', playId: 'com.ayaplus.subscriber', itunesTerm: 'AYA PAY Wallet', itunesCountry: 'mm' },
  { key: 'bank-cbpay', fallback: 'bank-cbpay.svg', label: 'CB Pay', type: 'app', playId: 'com.cbbank.cbmbanking', itunesTerm: 'CB Pay', itunesCountry: 'mm' },
  { key: 'bank-uabpay', fallback: 'bank-uabpay.svg', label: 'uabpay', type: 'app', playId: 'com.uab.uabpay', itunesTerm: 'uabpay', itunesCountry: 'mm' },
  { key: 'bank-krungthai', fallback: 'bank-krungthai.svg', label: 'Krungthai NEXT', type: 'app', playId: 'ktbcs.netbank', itunesTerm: 'Krungthai NEXT', itunesCountry: 'th' },
  { key: 'bank-truemoney', fallback: 'bank-truemoney.svg', label: 'TrueMoney Wallet', type: 'app', playId: 'th.co.truemoney.wallet', itunesTerm: 'TrueMoney', itunesCountry: 'th' },
  { key: 'bank-visa', fallback: 'bank-visa.svg', label: 'Visa Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=visa.com&sz=256', 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Visa_Inc._logo.svg/512px-Visa_Inc._logo.svg.png'] },

  // ---- 12 OFFICIAL TOP-UP CURRENCY & VOUCHER ICONS ----
  { key: 'item-dia', fallback: 'item-dia.svg', label: 'MLBB Diamonds', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png'] },
  { key: 'item-pass', fallback: 'item-pass.svg', label: 'Weekly Diamond Pass', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/Weekly_Diamond_Pass.png'] },
  { key: 'item-uc', fallback: 'item-uc.svg', label: 'PUBG Mobile UC', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/PUBG/100x100/60_PUBG_UC.png'] },
  { key: 'item-ff-dia', fallback: 'item-dia.svg', label: 'Free Fire Diamonds', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/FreeFire_diamonds.png'] },
  { key: 'item-hok-token', fallback: 'item-hok-token.svg', label: 'Honor of Kings Tokens', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/HonorOfKings/100x100/HOK_Tokens.png'] },
  { key: 'item-genshin-crystal', fallback: 'item-genshin-crystal.svg', label: 'Genesis Crystals', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/GENSHIN/100x100/Genesis_Crystal.png'] },
  { key: 'item-codm-cp', fallback: 'item-codm-cp.svg', label: 'COD Mobile CP', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/CODM/100x100/CODM_CP.png'] },
  { key: 'item-valorant-vp', fallback: 'item-valorant-vp.svg', label: 'Valorant Points', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/VALORANT/100x100/Valorant_Points.png'] },
  { key: 'item-robux', fallback: 'item-robux.svg', label: 'Roblox Robux', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Robux_2019_Logo_gold.svg/512px-Robux_2019_Logo_gold.svg.png'] },
  { key: 'item-steam', fallback: 'item-steam.svg', label: 'Steam Wallet', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=store.steampowered.com&sz=256'] },
  { key: 'item-tg-stars', fallback: 'item-tg-stars.svg', label: 'Telegram Stars', type: 'direct', directUrls: ['https://telegram.org/img/t_logo_2x.png'] },
  { key: 'item-gplay', fallback: 'item-gplay.svg', label: 'Google Play Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=play.google.com&sz=256'] },

  // ---- 5 OFFICIAL SOCIAL MEDIA LOGOS ----
  { key: 'social-facebook', fallback: 'social-facebook.svg', label: 'Facebook Official', type: 'app', playId: 'com.facebook.katana', itunesId: '284882215', itunesTerm: 'Facebook', directUrls: ['https://www.google.com/s2/favicons?domain=facebook.com&sz=256'] },
  { key: 'social-youtube', fallback: 'social-youtube.svg', label: 'YouTube Official', type: 'app', playId: 'com.google.android.youtube', itunesId: '544007664', itunesTerm: 'YouTube', directUrls: ['https://www.google.com/s2/favicons?domain=youtube.com&sz=256'] },
  { key: 'social-tiktok', fallback: 'social-tiktok.svg', label: 'TikTok Official', type: 'app', playId: 'com.zhiliaoapp.musically', itunesId: '835599320', itunesTerm: 'TikTok', directUrls: ['https://www.google.com/s2/favicons?domain=tiktok.com&sz=256'] },
  { key: 'social-telegram', fallback: 'social-telegram.svg', label: 'Telegram Official', type: 'app', playId: 'org.telegram.messenger', itunesId: '686449807', itunesTerm: 'Telegram Messenger', directUrls: ['https://telegram.org/img/t_logo_2x.png'] },
  { key: 'social-messenger', fallback: 'social-messenger.svg', label: 'Messenger Official', type: 'app', playId: 'com.facebook.orca', itunesId: '454638411', itunesTerm: 'Messenger', directUrls: ['https://www.google.com/s2/favicons?domain=messenger.com&sz=256'] },

  // ---- 18 OFFICIAL MLBB HERO PORTRAITS (FETCHED FROM OFFICIAL MOONTON GMS HERO API) ----
  ...[
    ['chou', 'Chou'], ['gusion', 'Gusion'], ['fanny', 'Fanny'], ['ling', 'Ling'],
    ['lancelot', 'Lancelot'], ['hayabusa', 'Hayabusa'], ['beatrix', 'Beatrix'], ['wanwan', 'Wanwan'],
    ['kagura', 'Kagura'], ['paquito', 'Paquito'], ['yuzhong', 'Yu Zhong'], ['benedetta', 'Benedetta'],
    ['julian', 'Julian'], ['harith', 'Harith'], ['suyou', 'Suyou'], ['lukas', 'Lukas'],
    ['franco', 'Franco'], ['miya', 'Miya'],
  ].map(([k, heroName]) => ({
    key: `hero-${k}`,
    fallback: `hero-${k}.svg`,
    label: `MLBB ${heroName}`,
    type: 'mlbb_hero',
    heroName,
  })),

  // ---- 8 OFFICIAL PUBG MOBILE WEAPONS & MAPS (PUBG.WIKI.GG — NON-CLOUDFLARE) ----
  ...[
    ['m416', ['M416']], ['awm', ['AWM']], ['akm', ['AKM']], ['m24', ['M24']],
    ['ump45', ['UMP45']], ['dbs', ['DBS']],
    ['warehouse', ['Warehouse', 'Team_Deathmatch']], ['erangel', ['Erangel']],
  ].map(([k, titles]) => ({
    key: `pubg-${k}`,
    fallback: `pubg-${k}.svg`,
    label: `PUBG ${titles[0]}`,
    type: 'wiki',
    wikis: ['https://pubg.wiki.gg/api.php', 'https://liquipedia.net/pubg/api.php'],
    titles,
  })),

  // ---- 6 OFFICIAL FREE FIRE CHARACTERS & WEAPONS ----
  ...[
    ['alok', ['Alok']], ['tatsuya', ['Tatsuya']], ['kelly', ['Kelly']],
    ['m1887', ['M1887']], ['deagle', ['Desert_Eagle']], ['cs', ['Clash_Squad']],
  ].map(([k, titles]) => ({
    key: `ff-${k}`,
    fallback: `ff-${k}.svg`,
    label: `Free Fire ${titles[0]}`,
    type: 'wiki',
    wikis: ['https://liquipedia.net/freefire/api.php'],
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
      headers: {
        'User-Agent': url.includes('wikimedia.org') || url.includes('liquipedia.net') || url.includes('wiki.gg') ? WIKI_UA : UA,
        Accept: 'image/png,image/webp,image/jpeg,image/*;q=0.9,*/*;q=0.1',
      },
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
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } }, 12000);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 300) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } catch (_) { return false; }
}

// Fetch ALL Official Moonton MLBB Hero Portraits in ONE API call (Akamai Official CDN!)
let mlbbHeroUrlCache = null;
async function loadMlbbOfficialHeroMap() {
  if (mlbbHeroUrlCache) return mlbbHeroUrlCache;
  const map = {};
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  // Source 1: Official Moonton GMS Hero Database API (akmweb.youngjoygame.com official portraits)
  try {
    const res = await fetchWithTimeout('https://api.gms.moontontech.com/api/gms/source/2669606/2756564', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': UA,
        Origin: 'https://www.mobilelegends.com',
        Referer: 'https://www.mobilelegends.com/',
      },
      body: JSON.stringify({ pageSize: 200, pageIndex: 1, filters: [], sorts: [] }),
    }, 12000);
    if (res.ok) {
      const json = await res.json();
      const recs = json?.data?.records || [];
      for (const rec of recs) {
        const d = rec?.data || {};
        const h = d.hero?.data || d;
        const name = h.name || d.name;
        const head = h.head || h.smallmap || d.head || d.smallmap || '';
        if (name && head && /^https?:\/\//i.test(head)) map[norm(name)] = head;
      }
    }
  } catch (_) {}

  // Source 2: MLBB Public Stats Hero List Mirror (contains official Moonton Akamai CDN URLs)
  if (Object.keys(map).length < 10) {
    try {
      const res = await fetchWithTimeout('https://mlbb-stats.ridwaanhall.com/api/hero-list/', {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
      }, 10000);
      if (res.ok) {
        const json = await res.json();
        const recs = json?.data?.records || json?.records || (Array.isArray(json) ? json : []);
        for (const rec of recs) {
          const d = rec?.data || rec || {};
          const h = d.hero?.data || d;
          const name = h.name || d.name;
          const head = h.head || h.smallmap || d.head || d.icon || '';
          if (name && head && /^https?:\/\//i.test(head)) map[norm(name)] = head;
        }
      }
    } catch (_) {}
  }

  // Source 3: Open MLBB Hero JSON mirror on GitHub Raw (official Moonton CDN icons)
  if (Object.keys(map).length < 10) {
    try {
      const res = await fetchWithTimeout('https://raw.githubusercontent.com/p3hndrx/MLBB-API/main/v1/hero-meta-final.json', {
        headers: { 'User-Agent': UA },
      }, 10000);
      if (res.ok) {
        const json = await res.json();
        const list = json?.data || (Array.isArray(json) ? json : []);
        for (const h of list) {
          const name = h.hero_name || h.name;
          const head = h.portrait || h.img || h.head || '';
          if (name && head && /^https?:\/\//i.test(head)) map[norm(name)] = head;
        }
      }
    } catch (_) {}
  }

  mlbbHeroUrlCache = map;
  console.log(`[TIVO Official Assets] MLBB Official Hero Index loaded: ${Object.keys(map).length} heroes`);
  return map;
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
    const urls = [];
    if (item.itunesId) {
      urls.push(`https://itunes.apple.com/lookup?id=${encodeURIComponent(item.itunesId)}&country=${encodeURIComponent(item.itunesCountry || 'us')}`);
      urls.push(`https://itunes.apple.com/lookup?id=${encodeURIComponent(item.itunesId)}&country=sg`);
    }
    if (item.itunesTerm) {
      const cc = item.itunesCountry ? `&country=${encodeURIComponent(item.itunesCountry)}` : '&country=us';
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

async function resolveAndDownloadItem(item, mlbbHeroMap = {}) {
  if (item.type === 'mlbb_hero') {
    const normKey = String(item.heroName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const heroUrl = mlbbHeroMap[normKey];
    if (heroUrl) {
      const saved = await downloadImageToOfficial(heroUrl, item.key);
      if (saved) return { urlPath: saved, source: 'Moonton Official MLBB CDN', status: 'official_real' };
    }
  }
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
        if (saved) return { urlPath: saved, source: wiki.includes('wiki.gg') ? 'Official Wiki.gg CDN' : 'Liquipedia Official', status: 'official_real' };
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
  return { urlPath: `/assets/images/${item.fallback}`, source: 'Official Vector Fallback', status: 'fallback' };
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
  return { version: 168, syncedCount: Object.values(items).filter((x) => x.status === 'official_real').length, totalCount: OFFICIAL_ITEMS.length, items };
}

function saveManifest(m) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8');
}

async function syncAllOfficialAssets() {
  mlbbHeroUrlCache = null;
  const mlbbHeroMap = await loadMlbbOfficialHeroMap();
  const m = loadManifest();
  const items = { ...(m.items || {}) };
  let syncedCount = 0;
  const batchSize = 5;
  for (let i = 0; i < OFFICIAL_ITEMS.length; i += batchSize) {
    const slice = OFFICIAL_ITEMS.slice(i, i + batchSize);
    const results = await Promise.all(slice.map(async (item) => ({ item, res: await resolveAndDownloadItem(item, mlbbHeroMap) })));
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
  const nextManifest = { version: Date.now(), syncTag: 'v16.8', syncedCount, totalCount: OFFICIAL_ITEMS.length, updatedAt: new Date().toISOString(), items };
  saveManifest(nextManifest);
  console.log(`[TIVO Official Assets] Complete: ${syncedCount}/${OFFICIAL_ITEMS.length} authentic official assets synced.`);
  return { ok: true, syncedCount, totalCount: OFFICIAL_ITEMS.length, version: nextManifest.version };
}

if (require.main === module) {
  syncAllOfficialAssets().catch((err) => console.error('[TIVO Official Assets] Sync warning:', err.message));
}

module.exports = { OFFICIAL_ITEMS, loadManifest, saveManifest, downloadImageToFile, syncAllOfficialAssets };
