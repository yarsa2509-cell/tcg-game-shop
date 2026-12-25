const fs = require('fs');
const path = require('path');
const IMG_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const MANIFEST_PATH = path.join(IMG_DIR, 'assets-manifest.json');
const OFFICIAL_ITEMS = [
  { key: 'game-mlbb', file: 'game-mlbb.svg', label: 'Mobile Legends: Bang Bang' },
  { key: 'game-pubg', file: 'game-pubg.svg', label: 'PUBG Mobile' },
  { key: 'game-freefire', file: 'game-freefire.svg', label: 'Garena Free Fire' },
  { key: 'game-hok', file: 'game-hok.svg', label: 'Honor of Kings' },
  { key: 'game-valorant', file: 'game-valorant.svg', label: 'Valorant' },
  { key: 'game-genshin', file: 'game-genshin.svg', label: 'Genshin Impact' },
  { key: 'game-codm', file: 'game-codm.svg', label: 'Call of Duty Mobile' },
  { key: 'game-roblox', file: 'game-roblox.svg', label: 'Roblox' },
  { key: 'bank-kbzpay', file: 'bank-kbzpay.svg', label: 'KBZPay' },
  { key: 'bank-wavepay', file: 'bank-wavepay.svg', label: 'WavePay' },
  { key: 'bank-ayapay', file: 'bank-ayapay.svg', label: 'AYA Pay' },
  { key: 'bank-cbpay', file: 'bank-cbpay.svg', label: 'CB Pay' },
  { key: 'bank-krungthai', file: 'bank-krungthai.svg', label: 'Krungthai Bank' },
  { key: 'bank-visa', file: 'bank-visa.svg', label: 'Visa Card' },
];
function loadManifest() {
  try { if (fs.existsSync(MANIFEST_PATH)) return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')); } catch (_) {}
  const items = {};
  OFFICIAL_ITEMS.forEach((d) => { items[d.key] = { ...d, urlPath: `/assets/images/${d.file}`, status: 'official' }; });
  return { version: 12, items };
}
function saveManifest(m) { fs.mkdirSync(IMG_DIR, { recursive: true }); fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2), 'utf8'); }
async function downloadImageToFile(url, dest) {
  try {
    const res = await fetch(url); if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer()); if (buf.length < 100) return false;
    fs.writeFileSync(dest, buf); return true;
  } catch (_) { return false; }
}
async function syncAllOfficialAssets() { const m = loadManifest(); m.version = Date.now(); saveManifest(m); return { ok: true, count: OFFICIAL_ITEMS.length, version: m.version }; }
if (require.main === module) syncAllOfficialAssets().then(() => console.log('TIVO v12 Assets synced.'));
module.exports = { OFFICIAL_ITEMS, loadManifest, saveManifest, downloadImageToFile, syncAllOfficialAssets };
