window.TIVO_CATALOG = {
  seasons: {
    winter: { id: 'winter', name: 'Winter Frost Season', badge: '/assets/images/season-winter.svg', particle: 'snow', color: '#38BDF8', mlbbTag: 'MLBB FROST STARLIGHT', pubgTag: 'PUBG WINTER ROYALE', ffTag: 'FF WINTERLANDS' },
    lunar: { id: 'lunar', name: 'Lunar Gold Championship', badge: '/assets/images/season-lunar.svg', particle: 'gold', color: '#FACC15', mlbbTag: 'MLBB GOLDEN MONTH', pubgTag: 'PUBG GOLDEN PASS', ffTag: 'FF LUNAR CLASH' },
    cyber: { id: 'cyber', name: 'Cyber Neon Arena', badge: '/assets/images/season-cyber.svg', particle: 'cyber', color: '#A855F7', mlbbTag: 'MLBB NEON HYPER', pubgTag: 'PUBG CYBER TDM', ffTag: 'FF CYBER BOOYAH' },
    blaze: { id: 'blaze', name: 'Summer Blaze Cup', badge: '/assets/images/season-blaze.svg', particle: 'embers', color: '#F97316', mlbbTag: 'MLBB BLAZE EVENT', pubgTag: 'PUBG DESERT STORM', ffTag: 'FF BLAZE RUSH' },
  },
  // Open, flexible mode presets (Users & Admin can ALSO type ANY custom XvsY!)
  modePresets: {
    mlbb: ['1vs1', '1vs2', '1vs3', '1vs4', '1vs5', '2vs2', '2vs3', '2vs4', '3vs3', '4vs4', '5vs5'],
    pubg: ['1vs1', '1vs2', '1vs3', '1vs4', '2vs2', '2vs3', '3vs2', '3vs3', '4vs4'],
    freefire: ['1vs1', '2vs2', '3vs3', '4vs4', '1vs2', '1vs4'],
    default: ['1vs1', '2vs2', '3vs3', '4vs4', '5vs5'],
  },
  roster: {
    mlbb: [
      { key: 'chou', name: 'Chou', role: 'Fighter', image: '/assets/images/hero-chou.svg' },
      { key: 'gusion', name: 'Gusion', role: 'Assassin', image: '/assets/images/hero-gusion.svg' },
      { key: 'fanny', name: 'Fanny', role: 'Assassin', image: '/assets/images/hero-fanny.svg' },
      { key: 'ling', name: 'Ling', role: 'Assassin', image: '/assets/images/hero-ling.svg' },
      { key: 'lancelot', name: 'Lancelot', role: 'Assassin', image: '/assets/images/hero-lancelot.svg' },
      { key: 'hayabusa', name: 'Hayabusa', role: 'Assassin', image: '/assets/images/hero-hayabusa.svg' },
      { key: 'beatrix', name: 'Beatrix', role: 'Marksman', image: '/assets/images/hero-beatrix.svg' },
      { key: 'wanwan', name: 'Wanwan', role: 'Marksman', image: '/assets/images/hero-wanwan.svg' },
      { key: 'kagura', name: 'Kagura', role: 'Mage', image: '/assets/images/hero-kagura.svg' },
      { key: 'paquito', name: 'Paquito', role: 'Fighter', image: '/assets/images/hero-paquito.svg' },
      { key: 'yuzhong', name: 'Yu Zhong', role: 'Fighter', image: '/assets/images/hero-yuzhong.svg' },
      { key: 'benedetta', name: 'Benedetta', role: 'Assassin', image: '/assets/images/hero-benedetta.svg' },
      { key: 'julian', name: 'Julian', role: 'Fighter', image: '/assets/images/hero-julian.svg' },
      { key: 'harith', name: 'Harith', role: 'Mage', image: '/assets/images/hero-harith.svg' },
      { key: 'suyou', name: 'Suyou', role: 'Assassin', image: '/assets/images/hero-suyou.svg' },
      { key: 'lukas', name: 'Lukas', role: 'Fighter', image: '/assets/images/hero-lukas.svg' },
      { key: 'franco', name: 'Franco', role: 'Tank', image: '/assets/images/hero-franco.svg' },
      { key: 'miya', name: 'Miya', role: 'Marksman', image: '/assets/images/hero-miya.svg' },
    ],
    pubg: [
      { key: 'm416', name: 'M416 TDM', role: 'Assault Rifle', image: '/assets/images/pubg-m416.svg' },
      { key: 'awm', name: 'AWM Sniper', role: 'Bolt Sniper', image: '/assets/images/pubg-awm.svg' },
      { key: 'akm', name: 'AKM 7.62', role: 'Assault Rifle', image: '/assets/images/pubg-akm.svg' },
      { key: 'm24', name: 'M24 Only', role: 'TDM Sniper', image: '/assets/images/pubg-m24.svg' },
      { key: 'ump45', name: 'UMP45 CQC', role: 'SMG', image: '/assets/images/pubg-ump45.svg' },
      { key: 'dbs', name: 'DBS Shotgun', role: 'Close Combat', image: '/assets/images/pubg-dbs.svg' },
      { key: 'warehouse', name: 'TDM Warehouse', role: 'Arena Map', image: '/assets/images/pubg-warehouse.svg' },
      { key: 'erangel', name: 'Erangel Room', role: 'Classic Map', image: '/assets/images/pubg-erangel.svg' },
    ],
    freefire: [
      { key: 'alok', name: 'Alok Rush', role: 'Support/Rush', image: '/assets/images/ff-alok.svg' },
      { key: 'tatsuya', name: 'Tatsuya Dash', role: 'Rusher', image: '/assets/images/ff-tatsuya.svg' },
      { key: 'kelly', name: 'Kelly Speed', role: 'Agility', image: '/assets/images/ff-kelly.svg' },
      { key: 'm1887', name: 'M1887 OneTap', role: 'Shotgun', image: '/assets/images/ff-m1887.svg' },
      { key: 'deagle', name: 'Desert Eagle', role: 'Headshot Only', image: '/assets/images/ff-deagle.svg' },
      { key: 'cs', name: 'Clash Squad', role: 'Custom Room', image: '/assets/images/ff-cs.svg' },
    ],
  },
  getRoster(gameKey) {
    return this.roster[gameKey] || this.roster.mlbb;
  },
  findItem(gameKey, heroKey) {
    const list = this.getRoster(gameKey);
    return list.find((x) => x.key === heroKey) || null;
  },
  laneMapPresets: {
    mlbb: ['Mid Lane Only', 'Gold Lane', 'EXP Lane', 'Jungle', 'Roam', 'All Lanes / Custom 5v5'],
    pubg: ['TDM Warehouse', 'TDM Ruins', 'Santorini 8v8', 'Erangel Custom', 'Livik Custom', 'M416 / Sniper Only'],
    freefire: ['Clash Squad', 'Lone Wolf 1v1', 'Bermuda Custom', 'One-Tap Desert Eagle'],
    default: ['Standard Match', 'Custom Room'],
  },
  getLanes(gameKey) {
    return this.laneMapPresets[gameKey] || this.laneMapPresets.default;
  },
  getModes(gameKey) {
    return this.modePresets[gameKey] || this.modePresets.default;
  },
  officialMap: {},
  resolveImg(urlPath) {
    if (!urlPath) return '';
    const m = String(urlPath).match(/\/assets\/images\/([a-z0-9_-]+)\.svg/i);
    if (m && this.officialMap[m[1]]) return this.officialMap[m[1]];
    return urlPath;
  },
  async hydrateOfficialAssets() {
    try {
      const base = window.TCG ? window.TCG.api('/api/assets/manifest') : '/api/assets/manifest';
      const d = await (await fetch(base)).json();
      if (d && d.ok && d.map) {
        this.officialMap = d.map;
        Object.keys(this.roster).forEach((gk) => {
          this.roster[gk] = this.roster[gk].map((item) => {
            const key = gk === 'mlbb' ? `hero-${item.key}` : gk === 'pubg' ? `pubg-${item.key}` : `ff-${item.key}`;
            return { ...item, image: d.map[key] || item.image };
          });
        });
      }
    } catch (_) {}
    return this.officialMap;
  }
};
