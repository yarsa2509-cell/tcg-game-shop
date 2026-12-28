window.TIVO_CATALOG = {
  gameThemes: {
    mlbb: {
      key: 'mlbb', name: 'Mobile Legends: Bang Bang', shortName: 'MLBB',
      logoFallback: '/assets/images/game-mlbb.svg',
      accent: '#3B82F6', accentBg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.45)',
      tag: 'MLBB OFFICIAL ARENA',
    },
    pubg: {
      key: 'pubg', name: 'PUBG Mobile', shortName: 'PUBG Mobile',
      logoFallback: '/assets/images/game-pubg.svg',
      accent: '#F59E0B', accentBg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.48)',
      tag: 'PUBG MOBILE ARENA',
    },
    freefire: {
      key: 'freefire', name: 'Free Fire', shortName: 'Free Fire',
      logoFallback: '/assets/images/game-freefire.svg',
      accent: '#EF4444', accentBg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.45)',
      tag: 'FREE FIRE TOURNAMENT',
    },
    hok: {
      key: 'hok', name: 'Honor of Kings', shortName: 'Honor of Kings',
      logoFallback: '/assets/images/game-hok.svg',
      accent: '#EAB308', accentBg: 'rgba(234,179,8,0.14)', border: 'rgba(234,179,8,0.45)',
      tag: 'HOK TOURNAMENT',
    },
    codm: {
      key: 'codm', name: 'Call of Duty: Mobile', shortName: 'COD Mobile',
      logoFallback: '/assets/images/game-codm.svg',
      accent: '#10B981', accentBg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.45)',
      tag: 'CODM TOURNAMENT',
    },
    valorant: {
      key: 'valorant', name: 'Valorant', shortName: 'Valorant',
      logoFallback: '/assets/images/game-valorant.svg',
      accent: '#F43F5E', accentBg: 'rgba(244,63,94,0.14)', border: 'rgba(244,63,94,0.45)',
      tag: 'VALORANT TOURNAMENT',
    },
  },
  officialTournamentTemplates: {
    mlbb: {
      server: 'SEA / Myanmar Official Custom Server (Tournament Mode)',
      rules: '၁။ MLBB Official Draft Pick (Custom Tournament Mode) ဖြင့် ယှဉ်ပြိုင်ရမည်။\n၂။ Skin / Emblem အကန့်အသတ်မရှိ — သို့သော် Map Hack, Script, Bug Abuse နှင့် Toxic စကားလုံးများ လုံးဝတားမြစ်သည်။\n၃။ ပွဲမစမီ ၁၅ မိနစ်အလို Custom Lobby ထဲ အချိန်မီဝင်ရောက်ရမည် (၁၀ မိနစ်နောက်ကျပါက Walkover ရှုံးသတ်မှတ်မည်)။\n၄။ Pause တစ်သင်းလျှင် အများဆုံး ၂ ကြိမ် (စုစုပေါင်း ၅ မိနစ်) သာ ခွင့်ပြုပြီး တရားဝင်ဒိုင်၏ ဆုံးဖြတ်ချက်သာ အတည်ဖြစ်သည်။',
    },
    pubg: {
      server: 'Asia Official Server (TPP / FPP Custom Room)',
      rules: '၁။ PUBG Mobile Asia Official Custom Room တွင် ဖုန်း/တက်ဘလက် Device ဖြင့်သာ ယှဉ်ပြိုင်ရမည် (Emulator, Config, ESP, Aimbot လုံးဝတားမြစ်)။\n၂။ Room ID နှင့် Password ကို ပွဲမစမီ ၁၅ မိနစ်အလို Official Match Pass မှတစ်ဆင့် ထုတ်ပြန်ပေးမည်။\n၃။ Teaming လုပ်ခြင်း၊ Bug Glitch အသုံးပြုခြင်း တွေ့ရှိပါက တစ်သင်းလုံး ချက်ချင်းထုတ်ပယ်မည်။\n၄။ ပွဲအပြီး Result Screenshot ကို အသင်းခေါင်းဆောင်မှ ပေးပို့အတည်ပြုရမည်။',
    },
    freefire: {
      server: 'Singapore / Asia Official Custom Room',
      rules: '၁။ Free Fire Official Custom Room (Clash Squad / Battle Royale) စည်းကမ်းအတိုင်း ယှဉ်ပြိုင်ရမည်။\n၂။ PC Emulator, Panel, Macro, Regedit နှင့် Cheat App များ လုံးဝတားမြစ်သည်။\n၃။ ပွဲချိန်မတိုင်မီ ၁၅ မိနစ်အလို Room ထဲ အချိန်မီဝင်ရောက်ရမည်။\n၄။ တရားဝင်ဒိုင်၏ အမှတ်ပေးစနစ်နှင့် ဆုံးဖြတ်ချက်သာ အတည်ဖြစ်သည်။',
    },
  },
  getGameTheme(gameKey) {
    const k = String(gameKey || 'mlbb').toLowerCase();
    const t = this.gameThemes[k] || {
      key: k, name: k.toUpperCase(), shortName: k.toUpperCase(),
      logoFallback: '/assets/images/tivo-logo.png',
      accent: '#3B82F6', accentBg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.4)',
      tag: 'TIVO OFFICIAL',
    };
    const officialLogo = (this.officialMap && this.officialMap[`game-${k}`]) || t.logoFallback;
    return { ...t, logo: officialLogo };
  },
  modePresets: {
    mlbb: ['1vs1', '2vs2', '3vs3', '4vs4', '5vs5'],
    pubg: ['1vs1', '2vs2', '3vs3', '4vs4'],
    default: ['1vs1', '2vs2', '3vs3', '4vs4', '5vs5'],
  },
  laneMapPresets: {
    mlbb: ['Mid Lane', 'Gold Lane', 'EXP Lane', 'Jungle', 'Roam', 'All Lanes (Custom)'],
    pubg: ['TDM Warehouse', 'TDM Ruins', 'Erangel Custom', 'Livik Custom', 'Miramar Custom', 'Sanhok Custom'],
    default: ['Custom Room'],
  },
  roster: {
    mlbb: [
      { key: 'chou', name: 'Chou', role: 'Fighter', lane: 'EXP / Roam', detail: '1v1 Freestyle • Burst & CC' },
      { key: 'gusion', name: 'Gusion', role: 'Assassin', lane: 'Mid / Jungle', detail: 'High-Speed Magic Burst' },
      { key: 'fanny', name: 'Fanny', role: 'Assassin', lane: 'Jungle', detail: 'Steel Cable Mobility' },
      { key: 'ling', name: 'Ling', role: 'Assassin', lane: 'Jungle', detail: 'Wall-Run Crit Assassin' },
      { key: 'lancelot', name: 'Lancelot', role: 'Assassin', lane: 'Jungle', detail: 'Dash Immunity & Burst' },
      { key: 'hayabusa', name: 'Hayabusa', role: 'Assassin', lane: 'Jungle', detail: 'Quad Shadow Outplay' },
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
      { key: 'alucard', name: 'Alucard', role: 'Fighter', lane: 'Jungle / EXP', detail: 'Lifesteal Chase Burst' },
      { key: 'zilong', name: 'Zilong', role: 'Fighter', lane: 'EXP Lane', detail: 'Spear Flip Split Push' },
      { key: 'layla', name: 'Layla', role: 'Marksman', lane: 'Gold Lane', detail: 'Long-Range Crit Cannon' },
      { key: 'granger', name: 'Granger', role: 'Marksman', lane: 'Gold / Jungle', detail: 'Rhapsody Crit Sniper' },
      { key: 'claude', name: 'Claude', role: 'Marksman', lane: 'Gold Lane', detail: 'Blazing Duet Mobility' },
      { key: 'brody', name: 'Brody', role: 'Marksman', lane: 'Gold Lane', detail: 'Abyss Mark Heavy Burst' },
      { key: 'moskov', name: 'Moskov', role: 'Marksman', lane: 'Gold Lane', detail: 'Spear Pin Attack Speed' },
      { key: 'lesley', name: 'Lesley', role: 'Marksman', lane: 'Gold Lane', detail: 'True-Damage Sniper' },
      { key: 'clint', name: 'Clint', role: 'Marksman', lane: 'Gold Lane', detail: 'Quick Draw Burst Poke' },
      { key: 'selena', name: 'Selena', role: 'Assassin / Mage', lane: 'Mid / Roam', detail: 'Abyssal Arrow Stun' },
      { key: 'lunox', name: 'Lunox', role: 'Mage', lane: 'Mid / Gold', detail: 'Chaos & Order Penetrate' },
      { key: 'valentina', name: 'Valentina', role: 'Mage', lane: 'Mid Lane', detail: 'Ultimate Copy & Dash' },
      { key: 'pharsa', name: 'Pharsa', role: 'Mage', lane: 'Mid Lane', detail: 'Feathered Air Strike' },
      { key: 'novaria', name: 'Novaria', role: 'Mage', lane: 'Mid / Roam', detail: 'Astral Recall Sniper' },
      { key: 'lapulapu', name: 'Lapu-Lapu', role: 'Fighter', lane: 'EXP Lane', detail: 'Heavy Sword Teamfight' },
      { key: 'arlott', name: 'Arlott', role: 'Fighter', lane: 'EXP / Roam', detail: 'Final Slash Dash Reset' },
      { key: 'nolan', name: 'Nolan', role: 'Assassin', lane: 'Jungle', detail: 'Cosmic Rift Fast Clear' },
      { key: 'joy', name: 'Joy', role: 'Assassin', lane: 'Jungle / EXP', detail: 'Rhythm Dash Immunity' },
      { key: 'fredrinn', name: 'Fredrinn', role: 'Tank / Fighter', lane: 'Jungle / EXP', detail: 'Appraiser Wrath Counter' },
      { key: 'khufra', name: 'Khufra', role: 'Tank', lane: 'Roam', detail: 'Bouncing Ball Anti-Dash' },
      { key: 'tigreal', name: 'Tigreal', role: 'Tank', lane: 'Roam', detail: 'Implosion Crowd Control' },
      { key: 'angela', name: 'Angela', role: 'Support', lane: 'Roam', detail: 'Heartguard Global Shield' }
    ],
    pubg: [
      { key: 'm416', name: 'M416', role: '5.56mm AR', lane: 'TDM / Classic', detail: 'Full-Auto Spray • Red Dot / 3x' },
      { key: 'awm', name: 'AWM', role: 'Bolt Sniper', lane: 'Sniper Only', detail: '.300 Magnum One-Shot Headshot' },
      { key: 'akm', name: 'AKM', role: '7.62mm AR', lane: 'Close Range', detail: 'High Base Damage Hip-Fire' },
      { key: 'm24', name: 'M24', role: 'TDM Sniper', lane: 'Warehouse 1v1', detail: 'Quick-Scope Bolt Sniper' },
      { key: 'ump45', name: 'UMP45', role: 'SMG', lane: 'CQC Rush', detail: '.45 ACP Laser Hip-Fire' },
      { key: 'dbs', name: 'DBS', role: 'Shotgun', lane: 'Close Combat', detail: 'Double-Barrel Burst Rush' },
      { key: 'scarl', name: 'SCAR-L', role: '5.56mm AR', lane: 'Mid Range', detail: 'Low Recoil Tactical Rifle' },
      { key: 'kar98k', name: 'Kar98k', role: 'Bolt Sniper', lane: 'Sniper Room', detail: 'Classic 7.62mm Sniper' },
      { key: 'warehouse', name: 'Warehouse (TDM)', role: 'TDM Room', lane: '1vs1 – 4vs4', detail: 'Fast Respawn Close-Quarters Arena' },
      { key: 'ruins', name: 'Ruins (TDM)', role: 'TDM Room', lane: '1vs1 – 4vs4', detail: 'Vertical Temple TDM Arena' },
      { key: 'erangel', name: 'Erangel Room', role: 'Classic Map', lane: 'Custom Room', detail: '8x8km Official Tournament Map' },
      { key: 'livik', name: 'Livik Room', role: 'Fast Map', lane: 'Custom Room', detail: '2x2km Fast-Paced Room' },
      { key: 'miramar', name: 'Miramar Room', role: 'Classic Map', lane: 'Custom Room', detail: 'Desert Sniper Tournament Map' },
      { key: 'm762', name: 'Beryl M762', role: '7.62mm AR', lane: 'TDM / Close', detail: 'High Fire-Rate Close Combat' },
      { key: 'aug', name: 'AUG A3', role: '5.56mm AR', lane: 'Mid Range', detail: 'Ultra-Stable Spray Rifle' },
      { key: 'groza', name: 'Groza', role: '7.62mm AR', lane: 'CQC Melt', detail: 'Fastest TTK Assault Rifle' },
      { key: 'vector', name: 'Vector', role: 'SMG', lane: 'Warehouse Rush', detail: 'Extreme Rate-of-Fire SMG' },
      { key: 'sanhok', name: 'Sanhok Room', role: 'Classic Map', lane: 'Custom Room', detail: '4x4km Jungle Action Room' }
    ],
  },
  getRoster(gameKey) {
    const k = String(gameKey || 'mlbb').toLowerCase() === 'pubg' ? 'pubg' : 'mlbb';
    const list = this.roster[k] || this.roster.mlbb;
    const prefix = k === 'mlbb' ? 'hero' : 'pubg';
    return list.map((item) => {
      const assetKey = `${prefix}-${item.key}`;
      const realUrl = item._syncedImg || (this.officialMap && this.officialMap[assetKey] && !this.officialMap[assetKey].endsWith('.svg') ? this.officialMap[assetKey] : '');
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
      if (d && d.ok && Array.isArray(d.mlbbHeroes) && d.mlbbHeroes.length >= 40) {
        this.roster.mlbb = d.mlbbHeroes.map((h) => ({
          key: h.key, name: h.name, role: h.role || 'Hero', lane: h.lane || 'All Lanes', detail: h.detail || 'Official MLBB Hero',
          _syncedImg: h.image && !String(h.image).endsWith('.svg') ? h.image : '',
        }));
      }
    } catch (_) {}
    return this.officialMap;
  }
};
