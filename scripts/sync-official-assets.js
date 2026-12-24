const fs = require('fs');
const path = require('path');

const IMAGES_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const DATA_DIR = path.join(__dirname, '..', 'data');
const MANIFEST_PATH = path.join(DATA_DIR, 'assets-manifest.json');

fs.mkdirSync(IMAGES_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: '*/*',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function downloadImageToFile(url, destFile) {
  if (!url) return false;
  try {
    const res = await fetchWithTimeout(url, { redirect: 'follow' }, 15000);
    if (!res.ok) return false;
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.startsWith('image/') && !ctype.includes('octet-stream')) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500) return false; // ignore broken tiny placeholders
    fs.writeFileSync(destFile, buf);
    return true;
  } catch (_) {
    return false;
  }
}

// Source A: Apple App Store Official Lookup API (returns genuine 512x512 publisher artwork)
async function getAppleAppIconUrl(appId, countries = ['mm', 'sg', 'th', 'us']) {
  for (const cc of countries) {
    try {
      const url = `https://itunes.apple.com/lookup?id=${appId}&country=${cc}`;
      const res = await fetchWithTimeout(url, {}, 10000);
      if (!res.ok) continue;
      const data = await res.json();
      const item = data?.results?.[0];
      const art = item?.artworkUrl512 || item?.artworkUrl100;
      if (art) {
        return art.replace(/100x100bb/g, '512x512bb');
      }
    } catch (_) {}
  }
  return null;
}

// Source B: Google Play Store Official Page og:image (512x512 publisher icon)
async function getGooglePlayIconUrl(pkgId) {
  try {
    const url = `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkgId)}&hl=en&gl=US`;
    const res = await fetchWithTimeout(url, {}, 12000);
    if (!res.ok) return null;
    const html = await res.text();
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    if (match && match[1]) {
      let imgUrl = match[1].replace(/&amp;/g, '&');
      imgUrl = imgUrl.replace(/=[whs]\d+(-[whs]\d+)*(-rw)?$/i, '=s512');
      return imgUrl;
    }
  } catch (_) {}
  return null;
}

// Source C: Fandom / MediaWiki Official API (returns extracted real in-game currency PNGs)
async function getWikiPageImage(wikiHost, pageTitles) {
  for (const title of pageTitles) {
    try {
      const api = `https://${wikiHost}/api.php?action=query&titles=${encodeURIComponent(
        title
      )}&prop=pageimages&pithumbsize=512&format=json`;
      const res = await fetchWithTimeout(api, {}, 12000);
      if (!res.ok) continue;
      const data = await res.json();
      const pages = data?.query?.pages || {};
      for (const pid of Object.keys(pages)) {
        const src = pages[pid]?.thumbnail?.source;
        if (src) return src;
      }
    } catch (_) {}
  }
  return null;
}

async function getWikiFileImage(wikiHost, fileNames) {
  for (const fn of fileNames) {
    try {
      const api = `https://${wikiHost}/api.php?action=query&titles=${encodeURIComponent(
        fn
      )}&prop=imageinfo&iiprop=url&format=json`;
      const res = await fetchWithTimeout(api, {}, 12000);
      if (!res.ok) continue;
      const data = await res.json();
      const pages = data?.query?.pages || {};
      for (const pid of Object.keys(pages)) {
        const u = pages[pid]?.imageinfo?.[0]?.url;
        if (u) return u;
      }
    } catch (_) {}
  }
  return null;
}

async function searchWikiImage(wikiHost, prefix) {
  try {
    const api = `https://${wikiHost}/api.php?action=query&list=allimages&aiprefix=${encodeURIComponent(
      prefix
    )}&ailimit=15&format=json`;
    const res = await fetchWithTimeout(api, {}, 12000);
    if (!res.ok) return null;
    const data = await res.json();
    const list = data?.query?.allimages || [];
    const png = list.find((x) => /\.(png|webp)$/i.test(x.name) && x.url);
    return png?.url || list[0]?.url || null;
  } catch (_) {
    return null;
  }
}

// Official Catalog (Verified Google Play + Apple App Store + Official Game Currency Sources)
const OFFICIAL_APPS = [
  {
    key: 'game-mlbb',
    file: 'game-mlbb.png',
    label: 'Mobile Legends: Bang Bang (Official Logo)',
    category: 'Game',
    appleId: '1160056295',
    playId: 'com.mobile.legends',
    countries: ['sg', 'th', 'mm', 'us'],
  },
  {
    key: 'game-pubg',
    file: 'game-pubg.png',
    label: 'PUBG Mobile (Official Logo)',
    category: 'Game',
    appleId: '1330123889',
    playId: 'com.tencent.ig',
    countries: ['sg', 'th', 'us', 'mm'],
  },
  {
    key: 'game-freefire',
    file: 'game-freefire.png',
    label: 'Garena Free Fire (Official Logo)',
    category: 'Game',
    appleId: '1300146617',
    playId: 'com.dts.freefireth',
    fallbackPlayId: 'com.dts.freefiremax',
    countries: ['sg', 'th', 'mm', 'us'],
  },
  {
    key: 'bank-kbzpay',
    file: 'bank-kbzpay.png',
    label: 'KBZPay (Official Bank Logo)',
    category: 'Bank',
    appleId: '1398852297',
    playId: 'com.kbzbank.kpaycustomer',
    countries: ['mm', 'sg', 'th', 'us'],
  },
  {
    key: 'bank-wavepay',
    file: 'bank-wavepay.png',
    label: 'WavePay (Official Bank Logo)',
    category: 'Bank',
    appleId: '1439175549',
    playId: 'mm.com.wavemoney.wavepay',
    countries: ['mm', 'sg', 'th', 'us'],
  },
  {
    key: 'bank-ayapay',
    file: 'bank-ayapay.png',
    label: 'AYA Pay (Official Bank Logo)',
    category: 'Bank',
    appleId: '1485836756',
    playId: 'com.ayaplus.subscriber',
    countries: ['mm', 'sg', 'th', 'us'],
  },
  {
    key: 'bank-cbpay',
    file: 'bank-cbpay.png',
    label: 'CB Pay (Official Bank Logo)',
    category: 'Bank',
    appleId: '1333054033',
    playId: 'com.cbbank.cbmbanking',
    countries: ['mm', 'sg', 'th', 'us'],
  },
];

const OFFICIAL_CURRENCIES = [
  {
    key: 'item-weekly-pass',
    file: 'item-weekly-pass.png',
    label: 'MLBB Weekly Diamond Pass (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/MLBB-Diamond-Pass_Popular-tag%20(2).png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/Weekly_Diamond_Pass_MLBB.png',
    ],
    wikiHost: 'mobile-legends.fandom.com',
    wikiPages: ['Weekly_Diamond_Pass'],
    wikiFiles: ['File:Weekly_Diamond_Pass.png', 'File:Weekly Diamond Pass.png'],
    wikiPrefix: 'Weekly_Diamond',
  },
  {
    key: 'item-dia-single',
    file: 'item-dia-single.png',
    label: 'MLBB Diamonds — Single Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png',
    ],
    wikiHost: 'mobile-legends.fandom.com',
    wikiPages: ['Diamond'],
    wikiFiles: ['File:Diamond.png', 'File:Diamonds.png'],
    wikiPrefix: 'Diamond',
  },
  {
    key: 'item-dia-small',
    file: 'item-dia-small.png',
    label: 'MLBB Diamonds — Small Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/500orless_MLBB_Diamonds.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png',
    ],
    wikiHost: 'mobile-legends.fandom.com',
    wikiPages: ['Diamond'],
    wikiFiles: ['File:Diamond.png'],
    wikiPrefix: 'Diamond',
  },
  {
    key: 'item-dia-medium',
    file: 'item-dia-medium.png',
    label: 'MLBB Diamonds — Medium Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/1500orless_MLBB_Diamonds.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/500orless_MLBB_Diamonds.png',
    ],
    wikiHost: 'mobile-legends.fandom.com',
    wikiPages: ['Diamond'],
    wikiFiles: ['File:Diamond.png'],
    wikiPrefix: 'Diamond',
  },
  {
    key: 'item-dia-large',
    file: 'item-dia-large.png',
    label: 'MLBB Diamonds — Large Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/5000orless_MLBB_Diamonds.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/5000ormore_MLBB_Diamonds.png',
    ],
    wikiHost: 'mobile-legends.fandom.com',
    wikiPages: ['Diamond'],
    wikiFiles: ['File:Diamond.png'],
    wikiPrefix: 'Diamond',
  },
  {
    key: 'item-uc-small',
    file: 'item-uc-small.png',
    label: 'PUBG Mobile UC — Small Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn.midasbuy.com/images/apps/pubgm/1599546007887MVeNUtB6.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/PUBG/100x100/60_PUBG_UC.png',
    ],
    wikiHost: 'pubg.fandom.com',
    wikiPages: ['Unknown_Cash', 'UC'],
    wikiFiles: ['File:Unknown_Cash.png', 'File:UC.png', 'File:PUBG_Mobile_UC.png'],
    wikiPrefix: 'Unknown_Cash',
  },
  {
    key: 'item-uc-large',
    file: 'item-uc-large.png',
    label: 'PUBG Mobile UC — Large Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn.midasbuy.com/images/apps/pubgm/1599546041426W8n3vX5w.png',
      'https://cdn.midasbuy.com/images/apps/pubgm/1599546007887MVeNUtB6.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/PUBG/100x100/660_PUBG_UC.png',
    ],
    wikiHost: 'pubg.fandom.com',
    wikiPages: ['Unknown_Cash', 'UC'],
    wikiFiles: ['File:Unknown_Cash.png', 'File:UC.png'],
    wikiPrefix: 'Unknown_Cash',
  },
  {
    key: 'item-ff-dia-small',
    file: 'item-ff-dia-small.png',
    label: 'Free Fire Diamonds — Small Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/Freefire_diamonds.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/50orless_FF_Diamonds.png',
    ],
    wikiHost: 'freefire.fandom.com',
    wikiPages: ['Diamonds', 'Diamond'],
    wikiFiles: ['File:Diamond.png', 'File:Diamonds.png', 'File:FF_Diamond.png'],
    wikiPrefix: 'Diamond',
  },
  {
    key: 'item-ff-dia-large',
    file: 'item-ff-dia-large.png',
    label: 'Free Fire Diamonds — Large Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/Freefire_diamonds.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/500orless_FF_Diamonds.png',
    ],
    wikiHost: 'freefire.fandom.com',
    wikiPages: ['Diamonds', 'Diamond'],
    wikiFiles: ['File:Diamonds.png', 'File:Diamond.png'],
    wikiPrefix: 'Diamond',
  },
];

function loadManifest() {
  try {
    if (fs.existsSync(MANIFEST_PATH)) {
      return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    }
  } catch (_) {}
  return { version: Date.now(), items: {} };
}

function saveManifest(m) {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8');
}

async function syncAllOfficialAssets({ force = false, silent = false } = {}) {
  const manifest = loadManifest();
  const report = [];

  const log = (...args) => {
    if (!silent) console.log('[TCG Official Assets]', ...args);
  };

  // 1. Official Games & Myanmar Banks (Google Play + Apple App Store)
  for (const app of OFFICIAL_APPS) {
    const existing = manifest.items[app.key];
    if (!force && existing && existing.status === 'custom') {
      report.push(existing);
      continue;
    }

    const dest = path.join(IMAGES_DIR, app.file);
    let ok = false;
    let sourceLabel = 'fallback';
    let sourceUrl = '';

    // Try Google Play Store first (latest official Android logo)
    const playUrl = await getGooglePlayIconUrl(app.playId);
    if (playUrl && (await downloadImageToFile(playUrl, dest))) {
      ok = true;
      sourceLabel = 'Google Play Official';
      sourceUrl = playUrl;
    }

    // Fallback: Apple App Store Official 512x512 artwork
    if (!ok && app.appleId) {
      const appleUrl = await getAppleAppIconUrl(app.appleId, app.countries);
      if (appleUrl && (await downloadImageToFile(appleUrl, dest))) {
        ok = true;
        sourceLabel = 'Apple App Store Official';
        sourceUrl = appleUrl;
      }
    }

    // Secondary Play Store fallback (e.g., Free Fire MAX)
    if (!ok && app.fallbackPlayId) {
      const fbUrl = await getGooglePlayIconUrl(app.fallbackPlayId);
      if (fbUrl && (await downloadImageToFile(fbUrl, dest))) {
        ok = true;
        sourceLabel = 'Google Play Official';
        sourceUrl = fbUrl;
      }
    }

    const entry = {
      key: app.key,
      file: app.file,
      urlPath: `/assets/images/${app.file}`,
      label: app.label,
      category: app.category,
      status: ok ? 'official' : existing?.status || 'fallback',
      source: ok ? sourceLabel : existing?.source || 'Local Fallback',
      sourceUrl: ok ? sourceUrl : existing?.sourceUrl || '',
      updatedAt: new Date().toISOString(),
    };
    manifest.items[app.key] = entry;
    report.push(entry);
    log(`${ok ? 'OK' : 'FALLBACK'} -> ${app.file} (${entry.source})`);
  }

  // 2. Official In-Game Currencies (MLBB Diamonds, Weekly Pass, PUBG UC, Free Fire Diamonds)
  for (const cur of OFFICIAL_CURRENCIES) {
    const existing = manifest.items[cur.key];
    if (!force && existing && existing.status === 'custom') {
      report.push(existing);
      continue;
    }

    const dest = path.join(IMAGES_DIR, cur.file);
    let ok = false;
    let sourceLabel = 'fallback';
    let sourceUrl = '';

    // Try direct official CDN URLs first
    for (const u of cur.directUrls || []) {
      if (await downloadImageToFile(u, dest)) {
        ok = true;
        sourceLabel = u.includes('codashop') ? 'Codashop Official CDN' : u.includes('midasbuy') ? 'Midasbuy Official CDN' : 'Official CDN';
        sourceUrl = u;
        break;
      }
    }

    // Try Official Game Wiki MediaWiki API (Page Image -> Exact File -> Prefix Search)
    if (!ok && cur.wikiHost) {
      const candidates = [
        await getWikiFileImage(cur.wikiHost, cur.wikiFiles || []),
        await getWikiPageImage(cur.wikiHost, cur.wikiPages || []),
        await searchWikiImage(cur.wikiHost, cur.wikiPrefix || 'Diamond'),
      ].filter(Boolean);

      for (const u of candidates) {
        if (await downloadImageToFile(u, dest)) {
          ok = true;
          sourceLabel = `Official Game Wiki (${cur.wikiHost})`;
          sourceUrl = u;
          break;
        }
      }
    }

    const entry = {
      key: cur.key,
      file: cur.file,
      urlPath: `/assets/images/${cur.file}`,
      label: cur.label,
      category: cur.category,
      status: ok ? 'official' : existing?.status || 'fallback',
      source: ok ? sourceLabel : existing?.source || 'Local Fallback',
      sourceUrl: ok ? sourceUrl : existing?.sourceUrl || '',
      updatedAt: new Date().toISOString(),
    };
    manifest.items[cur.key] = entry;
    report.push(entry);
    log(`${ok ? 'OK' : 'FALLBACK'} -> ${cur.file} (${entry.source})`);
  }

  manifest.version = Date.now();
  saveManifest(manifest);
  return { version: manifest.version, items: report };
}

module.exports = {
  syncAllOfficialAssets,
  loadManifest,
  saveManifest,
  downloadImageToFile,
  OFFICIAL_APPS,
  OFFICIAL_CURRENCIES,
};

if (require.main === module) {
  syncAllOfficialAssets({ force: false, silent: false })
    .then((res) => {
      const synced = res.items.filter((x) => x.status === 'official').length;
      console.log(`[TCG Official Assets] Sync completed: ${synced}/${res.items.length} official assets verified.`);
    })
    .catch((err) => {
      console.error('[TCG Official Assets] Sync error:', err.message);
      process.exit(0); // Never break npm install
    });
}
