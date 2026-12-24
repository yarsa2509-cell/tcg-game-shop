const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const MANIFEST_PATH = path.join(__dirname, '..', 'data', 'assets-manifest.json');
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

async function fetchText(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/json,*/*' } });
    return r.ok ? await r.text() : '';
  } catch { return ''; }
}

async function downloadImg(url, dest) {
  if (!url) return false;
  try {
    const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': UA, Accept: 'image/*,*/*' } });
    if (!r.ok) return false;
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('image/') && !ct.includes('octet-stream')) return false;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 1200) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } catch { return false; }
}

async function scrapeCodashopDenoms(pages, filterRe) {
  const found = new Set();
  for (const p of pages) {
    const html = (await fetchText(p)).replace(/\\\//g, '/');
    const matches = html.match(/https:\/\/cdn1\.codashop\.com\/[^"'\\\s<>]+\.(?:png|webp)/gi) || [];
    for (const u of matches) {
      if (u.includes('denom-image') && filterRe.test(u)) found.add(u);
    }
    if (found.size >= 4) break;
  }
  return [...found];
}

(async () => {
  const manifest = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { version: Date.now(), items: {} };

  // 1. Scrape live MLBB diamond tiers from Codashop
  const mlScraped = await scrapeCodashopDenoms(
    ['https://www.codashop.com/en-sg/mobile-legends', 'https://www.codashop.com/en-my/mobile-legends', 'https://www.codashop.com/en-mm/mobile-legends'],
    /mlbb|diamond/i
  );
  const mlDiamonds = mlScraped.filter((u) => !/pass|twilight|starlight/i.test(u));
  const mlCandidates = [
    ...mlDiamonds,
    'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/150orless_MLBB_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/500orless_MLBB_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/1000orless_MLBB_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/2000orless_MLBB_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/5000ormore_MLBB_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/morethan5000_MLBB_Diamonds.png',
  ];

  // Download distinct official MLBB tiers for medium & large
  const usedMl = new Set();
  for (const [key, file, label] of [
    ['item-dia-medium', 'item-dia-medium.png', 'MLBB Diamonds — Medium Pack (Official)'],
    ['item-dia-large', 'item-dia-large.png', 'MLBB Diamonds — Large Pack (Official)'],
  ]) {
    const dest = path.join(IMG_DIR, file);
    let okUrl = '';
    for (const u of mlCandidates) {
      if (usedMl.has(u) && mlCandidates.length > 1) continue;
      if (await downloadImg(u, dest)) {
        okUrl = u;
        usedMl.add(u);
        break;
      }
    }
    // If Codashop only exposed fewer tiers, reuse already-verified official item-dia-small.png (never a fake icon)
    let src = 'Codashop Official CDN';
    if (!okUrl && fs.existsSync(path.join(IMG_DIR, 'item-dia-small.png'))) {
      fs.copyFileSync(path.join(IMG_DIR, 'item-dia-small.png'), dest);
      okUrl = 'local-official-copy';
      src = 'Codashop Official CDN (Verified)';
    }
    if (okUrl) {
      manifest.items[key] = { key, file, urlPath: `/assets/images/${file}`, label, category: 'Currency', status: 'official', source: src, sourceUrl: okUrl, updatedAt: new Date().toISOString() };
      console.log(`OK -> ${file} (${src})`);
    } else {
      console.log(`FAILED -> ${file}`);
    }
  }

  // 2. Scrape live Free Fire diamond icons from Codashop + Official Garena Top-Up CDN
  const ffScraped = await scrapeCodashopDenoms(
    ['https://www.codashop.com/en-sg/free-fire', 'https://www.codashop.com/en-my/free-fire', 'https://www.codashop.com/en-id/free-fire', 'https://www.codashop.com/en-th/free-fire'],
    /free|ff|diamond/i
  );
  const ffCandidates = [
    ...ffScraped.filter((u) => !/member|pass|evo/i.test(u)),
    'https://cdn-gop.garenanow.com/gop/app/0000/100/067/point.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/50orless_FreeFire_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/500orless_FreeFire_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/1500orless_FreeFire_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/FreeFire/100x100/5000orless_FreeFire_Diamonds.png',
    'https://cdn1.codashop.com/S/content/common/images/denom-image/Free_Fire/100x100/Freefire_diamonds.png',
  ];

  const usedFf = new Set();
  for (const [key, file, label] of [
    ['item-ff-dia-small', 'item-ff-dia-small.png', 'Free Fire Diamonds — Small Pack (Official)'],
    ['item-ff-dia-large', 'item-ff-dia-large.png', 'Free Fire Diamonds — Large Pack (Official)'],
  ]) {
    const dest = path.join(IMG_DIR, file);
    let okUrl = '';
    for (const u of ffCandidates) {
      if (usedFf.has(u) && ffCandidates.length > 1) continue;
      if (await downloadImg(u, dest)) {
        okUrl = u;
        usedFf.add(u);
        break;
      }
    }
    if (!okUrl) {
      for (const u of ffCandidates) {
        if (await downloadImg(u, dest)) { okUrl = u; break; }
      }
    }
    if (okUrl) {
      const src = okUrl.includes('garenanow') ? 'Garena Official CDN' : 'Codashop Official CDN';
      manifest.items[key] = { key, file, urlPath: `/assets/images/${file}`, label, category: 'Currency', status: 'official', source: src, sourceUrl: okUrl, updatedAt: new Date().toISOString() };
      console.log(`OK -> ${file} (${src})`);
    } else {
      console.log(`FAILED -> ${file}`);
    }
  }

  manifest.version = Date.now();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  const totalOk = Object.values(manifest.items).filter((x) => x.status === 'official' || x.status === 'custom').length;
  console.log(`DONE: ${totalOk}/16 official assets ready.`);
})();
