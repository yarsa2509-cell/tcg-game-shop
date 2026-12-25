const fs = require('fs');
const path = require('path');

const IMAGES_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const DATA_DIR = path.join(__dirname, '..', 'data');
const MANIFEST_PATH = path.join(DATA_DIR, 'assets-manifest.json');

fs.mkdirSync(IMAGES_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: '*/*', ...(options.headers || {}) },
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
    if (buf.length < 1200) return false;
    fs.writeFileSync(destFile, buf);
    return true;
  } catch (_) {
    return false;
  }
}

async function getAppleAppIconUrl(appId, countries = ['mm', 'sg', 'th', 'us']) {
  for (const cc of countries) {
    try {
      const res = await fetchWithTimeout(`https://itunes.apple.com/lookup?id=${appId}&country=${cc}`, {}, 10000);
      if (!res.ok) continue;
      const data = await res.json();
      const art = data?.results?.[0]?.artworkUrl512 || data?.results?.[0]?.artworkUrl100;
      if (art) return art.replace(/100x100bb/g, '512x512bb');
    } catch (_) {}
  }
  return null;
}

async function getGooglePlayIconUrl(pkgId) {
  try {
    const res = await fetchWithTimeout(`https://play.google.com/store/apps/details?id=${encodeURIComponent(pkgId)}&hl=en&gl=US`, {}, 12000);
    if (!res.ok) return null;
    const html = await res.text();
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    if (match && match[1]) {
      return match[1].replace(/&amp;/g, '&').replace(/=[whs]\d+(-[whs]\d+)*(-rw)?$/i, '=s512');
    }
  } catch (_) {}
  return null;
}

async function scrapeCodashopDenoms(pages, filterRe) {
  const found = new Set();
  for (const p of pages) {
    try {
      const res = await fetchWithTimeout(p, {}, 12000);
      if (!res.ok) continue;
      const html = (await res.text()).replace(/\\\//g, '/');
      const matches = html.match(/https:\/\/cdn1\.codashop\.com\/[^"'\\\s<>]+\.(?:png|webp)/gi) || [];
      for (const u of matches) {
        if (u.includes('denom-image') && filterRe.test(u)) found.add(u);
      }
      if (found.size >= 4) break;
    } catch (_) {}
  }
  return [...found];
}

const OFFICIAL_APPS = [
  { key: 'game-mlbb', file: 'game-mlbb.png', label: 'Mobile Legends: Bang Bang (Official)', category: 'Game', appleId: '1160056295', playId: 'com.mobile.legends', countries: ['sg', 'th', 'mm', 'us'] },
  { key: 'game-pubg', file: 'game-pubg.png', label: 'PUBG Mobile (Official)', category: 'Game', appleId: '1330123889', playId: 'com.tencent.ig', countries: ['sg', 'th', 'us', 'mm'] },
  { key: 'game-freefire', file: 'game-freefire.png', label: 'Garena Free Fire (Official)', category: 'Game', appleId: '1300146617', playId: 'com.dts.freefireth', fallbackPlayId: 'com.dts.freefiremax', countries: ['sg', 'th', 'mm', 'us'] },
  { key: 'bank-kbzpay', file: 'bank-kbzpay.png', label: 'KBZPay (Official)', category: 'Bank', appleId: '1398852297', playId: 'com.kbzbank.kpaycustomer', countries: ['mm', 'sg', 'th', 'us'] },
  { key: 'bank-wavepay', file: 'bank-wavepay.png', label: 'WavePay (Official)', category: 'Bank', appleId: '1439175549', playId: 'mm.com.wavemoney.wavepay', countries: ['mm', 'sg', 'th', 'us'] },
  { key: 'bank-ayapay', file: 'bank-ayapay.png', label: 'AYA Pay / AYA Bank (Official)', category: 'Bank', appleId: '1485836756', playId: 'com.ayaplus.subscriber', fallbackPlayId: 'com.ayabank.mbanking', countries: ['mm', 'sg', 'th', 'us'] },
  { key: 'bank-cbpay', file: 'bank-cbpay.png', label: 'CB Pay (Official)', category: 'Bank', appleId: '1333054033', playId: 'com.cbbank.cbmbanking', countries: ['mm', 'sg', 'th', 'us'] },
  { key: 'bank-krungthai', file: 'bank-krungthai.png', label: 'Krungthai Bank NEXT (Official)', category: 'Bank', appleId: '436753378', playId: 'ktbcs.netbank', countries: ['th', 'sg', 'us'] },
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
  },
  {
    key: 'item-dia-single',
    file: 'item-dia-single.png',
    label: 'MLBB Diamonds — Single Pack (Official)',
    category: 'Currency',
    directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png'],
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
  },
  {
    key: 'item-dia-large',
    file: 'item-dia-large.png',
    label: 'MLBB Diamonds — Large Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/5000ormore_MLBB_Diamonds.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/500orless_MLBB_Diamonds.png',
    ],
  },
  {
    key: 'item-uc-small',
    file: 'item-uc-small.png',
    label: 'PUBG Mobile UC — Small Pack (Official)',
    category: 'Currency',
    directUrls: ['https://cdn.midasbuy.com/images/apps/pubgm/1599546007887MVeNUtB6.png'],
  },
  {
    key: 'item-uc-large',
    file: 'item-uc-large.png',
    label: 'PUBG Mobile UC — Large Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn.midasbuy.com/images/apps/pubgm/1599546041426W8n3vX5w.png',
      'https://cdn.midasbuy.com/images/apps/pubgm/1599546007887MVeNUtB6.png',
    ],
  },
  {
    key: 'item-ff-dia-small',
    file: 'item-ff-dia-small.png',
    label: 'Free Fire Diamonds — Small Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn-gop.garenanow.com/gop/app/0000/100/067/point.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/50orless_FreeFire_Diamonds.png',
    ],
  },
  {
    key: 'item-ff-dia-large',
    file: 'item-ff-dia-large.png',
    label: 'Free Fire Diamonds — Large Pack (Official)',
    category: 'Currency',
    directUrls: [
      'https://cdn-gop.garenanow.com/gop/app/0000/100/067/point.png',
      'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/500orless_FreeFire_Diamonds.png',
    ],
  },
];

function loadManifest() {
  try {
    if (fs.existsSync(MANIFEST_PATH)) return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  } catch (_) {}
  return { version: Date.now(), items: {} };
}

function saveManifest(m) {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8');
}

async function syncAllOfficialAssets({ force = false, silent = false } = {}) {
  const manifest = loadManifest();
  const report = [];
  const log = (...a) => { if (!silent) console.log('[TCG Official Assets]', ...a); };

  for (const app of OFFICIAL_APPS) {
    const existing = manifest.items[app.key];
    if (!force && existing && existing.status === 'custom') { report.push(existing); continue; }
    const dest = path.join(IMAGES_DIR, app.file);
    let ok = false, src = 'Local Fallback', srcUrl = '';

    const playUrl = await getGooglePlayIconUrl(app.playId);
    if (playUrl && (await downloadImageToFile(playUrl, dest))) {
      ok = true; src = 'Google Play Official'; srcUrl = playUrl;
    }
    if (!ok && app.appleId) {
      const appleUrl = await getAppleAppIconUrl(app.appleId, app.countries);
      if (appleUrl && (await downloadImageToFile(appleUrl, dest))) {
        ok = true; src = 'Apple App Store Official'; srcUrl = appleUrl;
      }
    }
    if (!ok && app.fallbackPlayId) {
      const fbUrl = await getGooglePlayIconUrl(app.fallbackPlayId);
      if (fbUrl && (await downloadImageToFile(fbUrl, dest))) {
        ok = true; src = 'Google Play Official'; srcUrl = fbUrl;
      }
    }
    const entry = {
      key: app.key, file: app.file, urlPath: `/assets/images/${app.file}`, label: app.label,
      category: app.category, status: ok ? 'official' : existing?.status || 'fallback',
      source: ok ? src : existing?.source || 'Local Fallback', sourceUrl: ok ? srcUrl : existing?.sourceUrl || '',
      updatedAt: new Date().toISOString(),
    };
    manifest.items[app.key] = entry;
    report.push(entry);
    log(`${ok ? 'OK' : 'FALLBACK'} -> ${app.file} (${entry.source})`);
  }

  // Live scrape fallback lists for MLBB & Free Fire
  const mlLive = await scrapeCodashopDenoms(['https://www.codashop.com/en-sg/mobile-legends'], /mlbb|diamond/i);
  const ffLive = await scrapeCodashopDenoms(['https://www.codashop.com/en-sg/free-fire'], /free|ff|diamond/i);

  for (const cur of OFFICIAL_CURRENCIES) {
    const existing = manifest.items[cur.key];
    if (!force && existing && existing.status === 'custom') { report.push(existing); continue; }
    const dest = path.join(IMAGES_DIR, cur.file);
    let ok = false, src = 'Local Fallback', srcUrl = '';

    const urls = [...(cur.directUrls || [])];
    if (cur.key.startsWith('item-dia-')) urls.push(...mlLive.filter((u) => !/pass|twilight/i.test(u)));
    if (cur.key.startsWith('item-ff-')) urls.push(...ffLive.filter((u) => !/member|pass/i.test(u)));

    for (const u of urls) {
      if (await downloadImageToFile(u, dest)) {
        ok = true;
        src = u.includes('garenanow') ? 'Garena Official CDN' : u.includes('midasbuy') ? 'Midasbuy Official CDN' : 'Codashop Official CDN';
        srcUrl = u;
        break;
      }
    }

    const entry = {
      key: cur.key, file: cur.file, urlPath: `/assets/images/${cur.file}`, label: cur.label,
      category: cur.category, status: ok ? 'official' : existing?.status || 'fallback',
      source: ok ? src : existing?.source || 'Local Fallback', sourceUrl: ok ? srcUrl : existing?.sourceUrl || '',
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

module.exports = { syncAllOfficialAssets, loadManifest, saveManifest, downloadImageToFile, OFFICIAL_APPS, OFFICIAL_CURRENCIES };

if (require.main === module) {
  syncAllOfficialAssets({ force: false, silent: false })
    .then((r) => console.log(`[TCG Official Assets] Completed: ${r.items.filter((x) => x.status === 'official').length}/${r.items.length} official.`))
    .catch((err) => { console.error(err.message); process.exit(0); });
}
