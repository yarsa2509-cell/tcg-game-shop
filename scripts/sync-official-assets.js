const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');
const OFFICIAL_DIR = path.join(IMG_DIR, 'official');
const MANIFEST_PATH = path.join(IMG_DIR, 'assets-manifest.json');
const MLBB_HEROES_JSON = path.join(IMG_DIR, 'mlbb-heroes.json');

fs.mkdirSync(OFFICIAL_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
const WIKI_UA = 'TIVOGamingShop/17.1 (https://tcg-game-shop.onrender.com; official-asset-sync)';

const OFFICIAL_ITEMS = [
  // ---- 11 OFFICIAL GLOBAL GAME & DIGITAL STORE LOGOS ----
  { key: 'game-mlbb', fallback: 'game-mlbb.svg', label: 'Mobile Legends: Bang Bang', type: 'app', playId: 'com.mobile.legends', itunesId: '1160056295', itunesTerm: 'Mobile Legends Bang Bang', itunesCountry: 'sg' },
  { key: 'game-pubg', fallback: 'game-pubg.svg', label: 'PUBG Mobile', type: 'app', playId: 'com.tencent.ig', itunesId: '1330123889', itunesTerm: 'PUBG MOBILE' },
  { key: 'game-freefire', fallback: 'game-freefire.svg', label: 'Garena Free Fire', type: 'app', playId: 'com.dts.freefireth', itunesId: '1300146617', itunesTerm: 'Free Fire' },
  { key: 'game-hok', fallback: 'game-hok.svg', label: 'Honor of Kings', type: 'app', playId: 'com.levelinfinite.sgameGlobal', itunesTerm: 'Honor of Kings' },
  { key: 'game-genshin', fallback: 'game-genshin.svg', label: 'Genshin Impact', type: 'app', playId: 'com.miHoYo.GenshinImpact', itunesId: '1517783697', itunesTerm: 'Genshin Impact' },
  { key: 'game-codm', fallback: 'game-codm.svg', label: 'Call of Duty: Mobile', type: 'app', playId: 'com.activision.callofduty.shooter', itunesId: '1287282214', itunesTerm: 'Call of Duty Mobile' },
  { key: 'game-valorant', fallback: 'game-valorant.svg', label: 'Valorant', type: 'app', playId: 'com.riotgames.mobile.leagueconnect', itunesId: '1077150310', itunesTerm: 'Riot Mobile', directUrls: ['https://www.google.com/s2/favicons?domain=playvalorant.com&sz=256'] },
  { key: 'game-roblox', fallback: 'game-roblox.svg', label: 'Roblox', type: 'app', playId: 'com.roblox.client', itunesId: '431946152', itunesTerm: 'Roblox' },
  { key: 'game-steam', fallback: 'game-steam.svg', label: 'Steam Wallet', type: 'app', playId: 'com.valvesoftware.android.steam.community', itunesId: '495369748', itunesTerm: 'Steam Mobile', directUrls: ['https://www.google.com/s2/favicons?domain=store.steampowered.com&sz=256'] },
  { key: 'game-telegram', fallback: 'game-telegram.svg', label: 'Telegram Stars & Premium', type: 'app', playId: 'org.telegram.messenger', itunesId: '686449807', itunesTerm: 'Telegram Messenger', directUrls: ['https://telegram.org/img/t_logo_2x.png'] },
  { key: 'game-gplay', fallback: 'game-gplay.svg', label: 'Google Play Gift Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=play.google.com&sz=256'] },

  // ---- 8 OFFICIAL PAYMENT LOGOS ----
  { key: 'bank-kbzpay', fallback: 'bank-kbzpay.svg', label: 'KBZPay', type: 'app', playId: 'com.kbzbank.kpaycustomer', itunesTerm: 'KBZPay', itunesCountry: 'mm' },
  { key: 'bank-wavepay', fallback: 'bank-wavepay.svg', label: 'WavePay', type: 'app', playId: 'mm.com.wavemoney.wavepay', itunesTerm: 'WavePay', itunesCountry: 'mm' },
  { key: 'bank-ayapay', fallback: 'bank-ayapay.svg', label: 'AYA Pay', type: 'app', playId: 'com.ayaplus.subscriber', itunesTerm: 'AYA PAY Wallet', itunesCountry: 'mm' },
  { key: 'bank-cbpay', fallback: 'bank-cbpay.svg', label: 'CB Pay', type: 'app', playId: 'com.cbbank.cbmbanking', itunesTerm: 'CB Pay', itunesCountry: 'mm' },
  { key: 'bank-uabpay', fallback: 'bank-uabpay.svg', label: 'uabpay', type: 'app', playId: 'com.uab.uabpay', itunesTerm: 'uabpay', itunesCountry: 'mm' },
  { key: 'bank-krungthai', fallback: 'bank-krungthai.svg', label: 'Krungthai NEXT', type: 'app', playId: 'ktbcs.netbank', itunesTerm: 'Krungthai NEXT', itunesCountry: 'th' },
  { key: 'bank-truemoney', fallback: 'bank-truemoney.svg', label: 'TrueMoney Wallet', type: 'app', playId: 'th.co.truemoney.wallet', itunesTerm: 'TrueMoney', itunesCountry: 'th' },
  { key: 'bank-visa', fallback: 'bank-visa.svg', label: 'Visa Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=visa.com&sz=256'] },

  // ---- 12 OFFICIAL CURRENCY & VOUCHER ICONS ----
  { key: 'item-dia', fallback: 'item-dia.svg', label: 'MLBB Diamonds', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png'] },
  { key: 'item-pass', fallback: 'item-pass.svg', label: 'Weekly Diamond Pass', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/MLBB_Weekly_Diamond_Pass.png'] },
  { key: 'item-uc', fallback: 'item-uc.svg', label: 'PUBG Mobile UC', type: 'wiki', wikis: ['https://pubg.wiki.gg/api.php'], titles: ['G-Coin', 'Unknown_Cash'] },
  { key: 'item-ff-dia', fallback: 'item-ff-dia.svg', label: 'Free Fire Diamonds', type: 'direct', directUrls: ['https://cdn1.codashop.com/S/content/common/images/denom-image/MLBB/100x100/50orless_MLBB_Diamonds.png'] },
  { key: 'item-hok-token', fallback: 'item-hok-token.svg', label: 'Honor of Kings Tokens', type: 'wiki', wikis: ['https://honorofkings.wiki.gg/api.php'], titles: ['Token', 'Tokens'] },
  { key: 'item-genshin-crystal', fallback: 'item-genshin-crystal.svg', label: 'Genesis Crystals', type: 'direct', directUrls: ['https://gi.yatta.moe/assets/UI/UI_ItemIcon_203.png', 'https://api.ambr.top/assets/UI/UI_ItemIcon_203.png'] },
  { key: 'item-codm-cp', fallback: 'item-codm-cp.svg', label: 'COD Mobile CP', type: 'wiki', wikis: ['https://cod.wiki.gg/api.php'], titles: ['COD_Points'] },
  { key: 'item-valorant-vp', fallback: 'item-valorant-vp.svg', label: 'Valorant Points', type: 'direct', directUrls: ['https://media.valorant-api.com/currencies/85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741/displayicon.png'] },
  { key: 'item-robux', fallback: 'item-robux.svg', label: 'Roblox Robux', type: 'direct', directUrls: ['https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Robux_2019_Logo_gold.svg/256px-Robux_2019_Logo_gold.svg.png'] },
  { key: 'item-steam', fallback: 'item-steam.svg', label: 'Steam Wallet', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=store.steampowered.com&sz=256'] },
  { key: 'item-tg-stars', fallback: 'item-tg-stars.svg', label: 'Telegram Stars', type: 'direct', directUrls: ['https://telegram.org/img/t_logo_2x.png'] },
  { key: 'item-gplay', fallback: 'item-gplay.svg', label: 'Google Play Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=play.google.com&sz=256'] },


  // ---- 20 OFFICIAL HIGH-DEMAND PRODUCTS, AI & PRO APPS (v32.0) ----
  { key: 'game-tiktok-coins', fallback: 'game-tiktok-coins.svg', label: 'TikTok Coins', type: 'app', playId: 'com.zhiliaoapp.musically', itunesId: '835599320', itunesTerm: 'TikTok', directUrls: ['https://www.google.com/s2/favicons?domain=tiktok.com&sz=256'] },
  { key: 'app-netflix', fallback: 'app-netflix.svg', label: 'Netflix', type: 'app', playId: 'com.netflix.mediaclient', itunesId: '363590051', itunesTerm: 'Netflix', directUrls: ['https://www.google.com/s2/favicons?domain=netflix.com&sz=256'] },
  { key: 'game-bloodstrike', fallback: 'game-bloodstrike.svg', label: 'Blood Strike', type: 'app', playId: 'com.netease.newspike', itunesId: '6443850949', itunesTerm: 'Blood Strike' },
  { key: 'game-garena', fallback: 'game-garena.svg', label: 'Garena', type: 'app', playId: 'com.garena.gaslite', itunesTerm: 'Garena', directUrls: ['https://www.google.com/s2/favicons?domain=garena.com&sz=256'] },
  { key: 'game-razer', fallback: 'game-razer.svg', label: 'Razer Gold', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=gold.razer.com&sz=256'] },
  { key: 'game-deltaforce', fallback: 'game-deltaforce.svg', label: 'Delta Force', type: 'app', playId: 'com.proxima.dfm', itunesTerm: 'Delta Force' },
  { key: 'game-supercell', fallback: 'game-supercell.svg', label: 'Clash of Clans', type: 'app', playId: 'com.supercell.clashofclans', itunesId: '529479190', itunesTerm: 'Clash of Clans' },
  { key: 'app-discord', fallback: 'app-discord.svg', label: 'Discord', type: 'app', playId: 'com.discord', itunesId: '985746746', itunesTerm: 'Discord', directUrls: ['https://www.google.com/s2/favicons?domain=discord.com&sz=256'] },
  { key: 'app-vpn', fallback: 'app-vpn.svg', label: 'NordVPN', type: 'app', playId: 'com.nordvpn.android', itunesId: '905953485', itunesTerm: 'NordVPN' },
  { key: 'app-disney', fallback: 'app-disney.svg', label: 'Disney+', type: 'app', playId: 'com.disney.disneyplus', itunesId: '1446075923', itunesTerm: 'Disney+', directUrls: ['https://www.google.com/s2/favicons?domain=disneyplus.com&sz=256'] },
  { key: 'ai-chatgpt', fallback: 'ai-chatgpt.svg', label: 'ChatGPT', type: 'app', playId: 'com.openai.chatgpt', itunesId: '6448311069', itunesTerm: 'ChatGPT', directUrls: ['https://www.google.com/s2/favicons?domain=openai.com&sz=256'] },
  { key: 'ai-claude', fallback: 'ai-claude.svg', label: 'Claude AI', type: 'app', playId: 'com.anthropic.claude', itunesId: '6473753684', itunesTerm: 'Claude', directUrls: ['https://www.google.com/s2/favicons?domain=claude.ai&sz=256'] },
  { key: 'ai-gemini', fallback: 'ai-gemini.svg', label: 'Google Gemini', type: 'app', playId: 'com.google.android.apps.bard', itunesId: '6477489729', itunesTerm: 'Google Gemini', directUrls: ['https://www.google.com/s2/favicons?domain=gemini.google.com&sz=256'] },
  { key: 'ai-midjourney', fallback: 'ai-midjourney.svg', label: 'Midjourney', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=midjourney.com&sz=256'] },
  { key: 'app-capcut', fallback: 'app-capcut.svg', label: 'CapCut', type: 'app', playId: 'com.lemon.lvoverseas', itunesId: '1500855883', itunesTerm: 'CapCut' },
  { key: 'app-canva', fallback: 'app-canva.svg', label: 'Canva', type: 'app', playId: 'com.canva.editor', itunesId: '897446215', itunesTerm: 'Canva', directUrls: ['https://www.google.com/s2/favicons?domain=canva.com&sz=256'] },
  { key: 'app-youtube', fallback: 'app-youtube.svg', label: 'YouTube Premium', type: 'app', playId: 'com.google.android.youtube', itunesId: '544007664', itunesTerm: 'YouTube' },
  { key: 'app-spotify', fallback: 'app-spotify.svg', label: 'Spotify', type: 'app', playId: 'com.spotify.music', itunesId: '324684580', itunesTerm: 'Spotify', directUrls: ['https://www.google.com/s2/favicons?domain=spotify.com&sz=256'] },
  { key: 'game-playstation', fallback: 'game-playstation.svg', label: 'PlayStation', type: 'app', playId: 'com.scee.psxandroid', itunesId: '410896080', itunesTerm: 'PlayStation App', directUrls: ['https://www.google.com/s2/favicons?domain=playstation.com&sz=256'] },
  { key: 'game-apple', fallback: 'game-apple.svg', label: 'Apple Gift Card', type: 'direct', directUrls: ['https://www.google.com/s2/favicons?domain=apple.com&sz=256'] },

  // ---- 6 OFFICIAL SOCIAL APP LOGOS ----
  { key: 'social-facebook', fallback: 'social-facebook.svg', label: 'Facebook Official', type: 'app', playId: 'com.facebook.katana', itunesId: '284882215', itunesTerm: 'Facebook', directUrls: ['https://www.google.com/s2/favicons?domain=facebook.com&sz=256'] },
  { key: 'social-youtube', fallback: 'social-youtube.svg', label: 'YouTube Official', type: 'app', playId: 'com.google.android.youtube', itunesId: '544007664', itunesTerm: 'YouTube', directUrls: ['https://www.google.com/s2/favicons?domain=youtube.com&sz=256'] },
  { key: 'social-tiktok', fallback: 'social-tiktok.svg', label: 'TikTok Official', type: 'app', playId: 'com.zhiliaoapp.musically', itunesId: '835599320', itunesTerm: 'TikTok', directUrls: ['https://www.google.com/s2/favicons?domain=tiktok.com&sz=256'] },
  { key: 'social-telegram', fallback: 'social-telegram.svg', label: 'Telegram Official', type: 'app', playId: 'org.telegram.messenger', itunesId: '686449807', itunesTerm: 'Telegram Messenger', directUrls: ['https://telegram.org/img/t_logo_2x.png'] },
  { key: 'social-messenger', fallback: 'social-messenger.svg', label: 'Messenger Official', type: 'app', playId: 'com.facebook.orca', itunesId: '454638411', itunesTerm: 'Messenger', directUrls: ['https://www.google.com/s2/favicons?domain=messenger.com&sz=256'] },
  { key: 'social-viber', fallback: 'social-viber.svg', label: 'Viber Official', type: 'app', playId: 'com.viber.voip', itunesId: '382617920', itunesTerm: 'Viber Messenger', directUrls: ['https://www.google.com/s2/favicons?domain=viber.com&sz=256'] },

  // ---- 18 OFFICIAL PUBG MOBILE WEAPONS & ROOMS/MAPS (PUBG.WIKI.GG) ----
  ...[
    ['m416', ['M416']], ['akm', ['AKM']], ['scarl', ['SCAR-L']], ['m762', ['Beryl_M762', 'M762']],
    ['aug', ['AUG_A3', 'AUG']], ['groza', ['Groza']], ['awm', ['AWM']], ['m24', ['M24']],
    ['kar98k', ['Kar98k']], ['ump45', ['UMP45']], ['vector', ['Vector']], ['dbs', ['DBS']],
    ['warehouse', ['Warehouse', 'Team_Deathmatch']], ['ruins', ['Ruins']],
    ['erangel', ['Erangel']], ['livik', ['Livik']], ['miramar', ['Miramar']], ['sanhok', ['Sanhok']],
  ].map(([k, titles]) => ({
    key: `pubg-${k}`,
    fallback: 'game-pubg.svg',
    label: `PUBG ${titles[0]}`,
    type: 'wiki',
    wikis: ['https://pubg.wiki.gg/api.php'],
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
        'User-Agent': url.includes('wikimedia.org') || url.includes('wiki.gg') ? WIKI_UA : UA,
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

async function fetchAllMlbbOfficialHeroes() {
  const heroes = [];
  const seen = new Set();
  const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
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
    }, 15000);
    if (res.ok) {
      const json = await res.json();
      const recs = json?.data?.records || [];
      for (const rec of recs) {
        const d = rec?.data || {};
        const h = d.hero?.data || d;
        const name = String(h.name || d.name || '').trim();
        const head = String(h.head || h.smallmap || d.head || d.smallmap || '').trim();
        const slug = slugify(name);
        if (!name || !slug || seen.has(slug)) continue;
        seen.add(slug);
        const roles = (h.sortlabel || d.sortlabel || []).filter(Boolean);
        const lanes = (h.roadsortlabel || d.roadsortlabel || []).filter(Boolean);
        const specs = (h.speciality || d.speciality || []).filter(Boolean);
        heroes.push({
          key: slug,
          name,
          role: roles.join(' / ') || 'Hero',
          lane: lanes.join(' / ') || 'All Lanes',
          detail: specs.join(' • ') || 'Official MLBB Hero',
          remoteHead: head,
        });
      }
    }
  } catch (_) {}
  heroes.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`[TIVO Official Assets] MLBB Official Hero Index loaded: ${heroes.length} heroes`);
  return heroes;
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
        if (saved) return { urlPath: saved, source: 'Official Wiki.gg CDN', status: 'official_real' };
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
  return { urlPath: `/assets/images/${item.fallback}`, source: 'Official Vector Asset', status: 'fallback' };
}

function loadMlbbHeroCatalog() {
  try {
    if (fs.existsSync(MLBB_HEROES_JSON)) {
      const parsed = JSON.parse(fs.readFileSync(MLBB_HEROES_JSON, 'utf8'));
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch (_) {}
  return [];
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
  return { version: 171, syncedCount: Object.values(items).filter((x) => x.status === 'official_real').length, totalCount: OFFICIAL_ITEMS.length, items };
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
        console.log(`[TIVO Official Assets] VECTOR -> ${item.key} (${item.fallback})`);
      }
    });
  }

  const allHeroes = await fetchAllMlbbOfficialHeroes();
  const heroCatalog = [];
  const hBatch = 10;
  for (let i = 0; i < allHeroes.length; i += hBatch) {
    const slice = allHeroes.slice(i, i + hBatch);
    const resList = await Promise.all(slice.map(async (h) => {
      const aKey = `hero-${h.key}`;
      let saved = null;
      if (h.remoteHead) saved = await downloadImageToOfficial(h.remoteHead, aKey);
      if (!saved) {
        for (const ext of ['.png', '.webp', '.jpg']) {
          if (fs.existsSync(path.join(OFFICIAL_DIR, `${aKey}${ext}`))) {
            saved = `/assets/images/official/${aKey}${ext}`;
            break;
          }
        }
      }
      return { h, aKey, saved };
    }));
    resList.forEach(({ h, aKey, saved }) => {
      const urlPath = saved || '/assets/images/game-mlbb.svg';
      const status = saved ? 'official_real' : 'fallback';
      if (saved) syncedCount += 1;
      items[aKey] = { key: aKey, label: `MLBB ${h.name}`, urlPath, source: saved ? 'Moonton Official MLBB CDN' : 'Fallback', status };
      heroCatalog.push({ key: h.key, name: h.name, role: h.role, lane: h.lane, detail: h.detail, image: urlPath });
    });
  }
  if (heroCatalog.length) {
    fs.writeFileSync(MLBB_HEROES_JSON, JSON.stringify(heroCatalog, null, 2), 'utf8');
    console.log(`[TIVO Official Assets] Saved FULL ${heroCatalog.length} MLBB Heroes to mlbb-heroes.json!`);
  }

  const totalCount = OFFICIAL_ITEMS.length + allHeroes.length;
  const nextManifest = { version: Date.now(), syncTag: 'v17.1', syncedCount, totalCount, mlbbHeroCount: heroCatalog.length, updatedAt: new Date().toISOString(), items };
  saveManifest(nextManifest);
  console.log(`[TIVO Official Assets] Complete: ${syncedCount}/${totalCount} authentic official assets synced.`);
  return { ok: true, syncedCount, totalCount, mlbbHeroCount: heroCatalog.length, version: nextManifest.version };
}

if (require.main === module) {
  syncAllOfficialAssets().catch((err) => console.error('[TIVO Official Assets] Sync warning:', err.message));
}

module.exports = { OFFICIAL_ITEMS, loadManifest, loadMlbbHeroCatalog, saveManifest, downloadImageToFile, syncAllOfficialAssets };
