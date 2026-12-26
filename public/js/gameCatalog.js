window.TIVO_CATALOG = {
  gameThemes: {
    mlbb: {
      key: 'mlbb', name: 'Mobile Legends: Bang Bang', shortName: 'MLBB',
      logoFallback: '/assets/images/game-mlbb.svg',
      accent: '#3B82F6', accentBg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.45)',
      tag: 'MLBB OFFICIAL ARENA', modeHint: '1vs1 – 5vs5',
    },
    pubg: {
      key: 'pubg', name: 'PUBG Mobile', shortName: 'PUBG Mobile',
      logoFallback: '/assets/images/game-pubg.svg',
      accent: '#F59E0B', accentBg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.48)',
      tag: 'PUBG MOBILE ARENA', modeHint: '1vs1 – 4vs4',
    },
    freefire: {
      key: 'freefire', name: 'Free Fire', shortName: 'Free Fire',
      logoFallback: '/assets/images/game-freefire.svg',
      accent: '#EF4444', accentBg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.45)',
      tag: 'FREE FIRE ARENA', modeHint: '1vs1 – 4vs4',
    },
    hok: {
      key: 'hok', name: 'Honor of Kings', shortName: 'Honor of Kings',
      logoFallback: '/assets/images/game-hok.svg',
      accent: '#EAB308', accentBg: 'rgba(234,179,8,0.14)', border: 'rgba(234,179,8,0.45)',
      tag: 'HOK ARENA', modeHint: '1vs1 – 5vs5',
    },
    codm: {
      key: 'codm', name: 'Call of Duty: Mobile', shortName: 'COD Mobile',
      logoFallback: '/assets/images/game-codm.svg',
      accent: '#10B981', accentBg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.45)',
      tag: 'CODM ARENA', modeHint: '1vs1 – 5vs5',
    },
    valorant: {
      key: 'valorant', name: 'Valorant', shortName: 'Valorant',
      logoFallback: '/assets/images/game-valorant.svg',
      accent: '#F43F5E', accentBg: 'rgba(244,63,94,0.14)', border: 'rgba(244,63,94,0.45)',
      tag: 'VALORANT ARENA', modeHint: '1vs1 – 5vs5',
    },
  },
  getGameTheme(gameKey) {
    const k = String(gameKey || 'mlbb').toLowerCase();
    const t = this.gameThemes[k] || {
      key: k, name: k.toUpperCase(), shortName: k.toUpperCase(),
      logoFallback: '/assets/images/tivo-logo.svg',
      accent: '#3B82F6', accentBg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.4)',
      tag: 'TIVO OFFICIAL', modeHint: '1vs1 – 5vs5',
    };
    const officialLogo = (this.officialMap && this.officialMap[`game-${k}`]) || t.logoFallback;
    return { ...t, logo: officialLogo };
  },
  modePresets: {
    mlbb: ['1vs1', '1vs2', '1vs3', '1vs4', '1vs5', '2vs2', '2vs3', '2vs4', '3vs3', '4vs4', '5vs5'],
    pubg: ['1vs1', '1vs2', '1vs3', '1vs4', '2vs2', '2vs3', '3vs2', '3vs3', '4vs4'],
    freefire: ['1vs1', '1vs2', '1vs4', '2vs2', '3vs3', '4vs4'],
    hok: ['1vs1', '2vs2', '3vs3', '5vs5'],
    codm: ['1vs1', '2vs2', '5vs5'],
    valorant: ['1vs1', '2vs2', '5vs5'],
    default: ['1vs1', '2vs2', '3vs3', '4vs4', '5vs5'],
  },
  laneMapPresets: {
    mlbb: ['Mid Lane Only', 'Gold Lane', 'EXP Lane', 'Jungle', 'Roam', 'All Lanes / Custom 5v5'],
    pubg: ['TDM Warehouse', 'TDM Ruins', 'Santorini 8v8', 'Erangel Custom', 'Livik Custom', 'M416 / Sniper Only'],
    freefire: ['Clash Squad', 'Lone Wolf 1v1', 'Bermuda Custom', 'One-Tap Desert Eagle'],
    default: ['Standard Match', 'Custom Room'],
  },
  roster: {
    mlbb: [
      { key: 'chou', name: 'Chou', role: 'Fighter', lane: 'EXP / Roam', detail: '1v1 Freestyle • Burst & CC' },
      { key: 'gusion', name: 'Gusion', role: 'Assassin', lane: 'Mid / Jungle', detail: 'High-Speed Magic Burst' },
      { key: 'fanny', name: 'Fanny', role: 'Assassin', lane: 'Jungle', detail: 'Steel Cable Mobility' },
      { key: 'ling', name: 'Ling', role: 'Assassin', lane: 'Jungle', detail: 'Wall-Run Crit Assassin' },
      { key: 'lancelot', name: 'Lancelot', role: 'Assassin', lane: 'Jungle', detail: 'Dash Immunity & Burst' },
      { key: 'hayabusa', name: 'Hayabusa', role: 'Assassin', lane: 'Jungle', detail: 'Quad Shadow 1v1 Outplay' },
      { key: 'beatrix', name: 'Beatrix', role: 'Marksman', lane: 'Gold Lane', detail: '4-Weapon Tactical Sniper' },
      { key: 'wanwan', name: 'Wanwan', role: 'Marksman', lane: 'Gold Lane', detail: 'Weakness Purify Mobility' },
      { key: 'kagura', name: 'Kagura', role: 'Mage', lane: 'Mid Lane', detail: 'Umbrella Burst & Purify' },
      { key: 'paquito', name: 'Paquito', role: 'Fighter', lane: 'EXP / Jungle', detail: 'Combo Shield & Knockup' },
      { key: 'yuzhong', name: 'Yu Zhong', role: 'Fighter', lane: 'EXP Lane', detail: 'Black Dragon Sustain' },
      { key: 'benedetta', name: 'Benedetta', role: 'Assassin', lane: 'EXP / Jungle', detail: 'Swordout Dash Counter' },
      { key: 'julian', name: 'Julian', role: 'Fighter / Mage', lane: 'Mid / Jungle', detail: 'Enhanced Level-3 Combo' },
      { key: 'harith', name: 'Harith', role: 'Mage', lane: 'Gold / Mid', detail: 'Chrono Dash Shield' },
      { key: 'suyou', name: 'Suyou', role: 'Assassin', lane: 'Jungle', detail: 'Mortal / Immortal Form' },
      { key: 'lukas', name: 'Lukas', role: 'Fighter', lane: 'EXP / Jungle', detail: 'Sacred Beast Transform' },
      { key: 'franco', name: 'Franco', role: 'Tank', lane: 'Roam', detail: 'Iron Hook & Suppress' },
      { key: 'miya', name: 'Miya', role: 'Marksman', lane: 'Gold Lane', detail: 'Late-Game Attack Speed' },
    ],
    pubg: [
      { key: 'm416', name: 'M416', role: '5.56mm AR', lane: 'TDM / Classic', detail: 'Full-Auto Spray • Red Dot / 3x' },
      { key: 'awm', name: 'AWM', role: 'Bolt Sniper', lane: 'Sniper Only', detail: '.300 Magnum One-Shot Headshot' },
      { key: 'akm', name: 'AKM', role: '7.62mm AR', lane: 'Close Range', detail: 'High Base Damage Hip-Fire' },
      { key: 'm24', name: 'M24', role: 'TDM Sniper', lane: 'Warehouse 1v1', detail: 'Quick-Scope Bolt Sniper' },
      { key: 'ump45', name: 'UMP45', role: 'SMG', lane: 'CQC Rush', detail: '.45 ACP Laser Hip-Fire' },
      { key: 'dbs', name: 'DBS', role: 'Shotgun', lane: 'Close Combat', detail: 'Double-Barrel Burst Rush' },
      { key: 'warehouse', name: 'Warehouse', role: 'Arena Map', lane: 'TDM 1v1–4v4', detail: 'Fast Respawn Close-Quarters' },
      { key: 'erangel', name: 'Erangel', role: 'Classic Map', lane: 'Custom Room', detail: '8x8km Tactical Battle Royale' },
    ],
    freefire: [
      { key: 'alok', name: 'Alok', role: 'Support', lane: 'Clash Squad', detail: 'Drop the Beat Speed + Heal' },
      { key: 'tatsuya', name: 'Tatsuya', role: 'Rusher', lane: '1v1 / CS', detail: 'Rebel Rush Rapid Dash' },
      { key: 'kelly', name: 'Kelly', role: 'Agility', lane: 'All Modes', detail: 'Deadly Velocity Sprint' },
      { key: 'm1887', name: 'M1887', role: 'Shotgun', lane: 'One-Tap', detail: 'Double-Shot High Armor Pierce' },
      { key: 'deagle', name: 'Desert Eagle', role: 'Pistol', lane: 'Headshot Only', detail: 'One-Tap Precision Match' },
      { key: 'cs', name: 'Clash Squad', role: '4vs4 Room', lane: 'Custom 7 Rounds', detail: 'Competitive Economy Mode' },
    ],
  },
  getRoster(gameKey) {
    const k = String(gameKey || 'mlbb').toLowerCase();
    const list = this.roster[k] || this.roster.mlbb;
    const prefix = k === 'mlbb' ? 'hero' : k === 'pubg' ? 'pubg' : 'ff';
    return list.map((item) => {
      const assetKey = `${prefix}-${item.key}`;
      const realUrl = this.officialMap && this.officialMap[assetKey] && !this.officialMap[assetKey].endsWith('.svg') ? this.officialMap[assetKey] : '';
      return { ...item, gameKey: k, assetKey, realImage: realUrl };
    });
  },
  findItem(gameKey, heroKey) {
    return this.getRoster(gameKey).find((x) => x.key === heroKey) || null;
  },
  getLanes(gameKey) {
    return this.laneMapPresets[String(gameKey || 'mlbb').toLowerCase()] || this.laneMapPresets.default;
  },
  getModes(gameKey) {
    return this.modePresets[String(gameKey || 'mlbb').toLowerCase()] || this.modePresets.default;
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
      if (d && d.ok && d.map) this.officialMap = d.map;
    } catch (_) {}
    return this.officialMap;
  }
};
