async function callEngine(messages, env, maxTokens = 1100, overrideModel = '') {
  const apiKey = String(env.groqApiKey || '').trim();
  const model = String(overrideModel || env.groqModel || 'llama-3.3-70b-versatile').trim();
  if (!apiKey) throw new Error('ENGINE_KEY_MISSING');
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.45, max_tokens: maxTokens }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
  return data.choices?.[0]?.message?.content?.trim() || '';
}

// Strict identity shield: NEVER let any third-party AI/model/provider name appear to users!
function sanitizeTivoIdentity(text) {
  let out = String(text || '');
  out = out.replace(/\b(ChatGPT|OpenAI|Groq|Meta\s*AI|Llama[\s\-\d\.]*[a-zA-Z]*|Claude|Anthropic|Google\s*Gemini|Gemini\s*AI|GROQ_API_KEY)\b/gi, 'TIVO AI');
  out = out.replace(/TIVO AI\s+TIVO AI/gi, 'TIVO AI');
  return out.trim();
}

function formatSocialLinksBlock(socialLinks = {}, lang = 'my') {
  const defs = [
    ['facebook', 'Facebook Official'],
    ['tiktok', 'TikTok Official'],
    ['telegram', 'Telegram Official'],
    ['messenger', 'Messenger Official'],
    ['youtube', 'YouTube Official'],
    ['viber', 'Viber Official'],
  ];
  const lines = defs
    .filter(([k]) => socialLinks && socialLinks[k] && String(socialLinks[k]).trim())
    .map(([k, lbl]) => `• [${lbl}](${String(socialLinks[k]).trim()})`);
  if (!lines.length) return '';
  const head = lang === 'en' ? '**Official TIVO Channels:**' : lang === 'th' ? '**ช่องทางทางการของ TIVO:**' : '**TIVO တရားဝင် ဆက်သွယ်ရန် လင့်ခ်များ:**';
  return `${head}\n${lines.join('\n')}`;
}

function buildSmartLocalReply({ userText, page, lang, ctx, hasImage = false }) {
  const q = String(userText || '').toLowerCase();
  const isEn = lang === 'en';
  const isTh = lang === 'th';
  const socBlock = formatSocialLinksBlock(ctx.socialLinks, lang);

  // Identity question guard
  if (/(who are you|what ai|chatgpt|openai|groq|llama|claude|gemini|မင်းဘယ်သူ|ဘာ ai|ဘယ် ai|ဘယ်သူလုပ်)/i.test(q)) {
    return isEn
      ? `I am **TIVO AI**, the official intelligent assistant created exclusively for **TIVO Gaming Shop**.\nI can help you with live game top-up prices & discounts, TIVO Card wallet top-ups, official tournaments, MLBB & PUBG wagers, official contact links, image analysis, and general gaming questions.`
      : isTh
        ? `ฉันคือ **TIVO AI** ผู้ช่วยอัจฉริยะอย่างเป็นทางการของ **TIVO Gaming Shop** ครับ สามารถช่วยเช็กราคา/ส่วนลดเติมเกม, วิธีเติมเงิน, ทัวร์นาเมนต์, อารีน่า MLBB & PUBG และช่องทางติดต่อทางการได้ครบทุกเรื่อง`
        : `ကျွန်တော်က **TIVO Gaming Shop** အတွက် သီးသန့်ဖန်တီးထားသော တရားဝင် **TIVO AI** ဖြစ်ပါတယ်။\nစတိုးဈေးနှုန်းနှင့် လျှော့ဈေးများ၊ TIVO Card ငွေဖြည့်နည်း၊ ပြိုင်ပွဲနှင့် ကြေးပွဲများ၊ တရားဝင်ဆက်သွယ်ရန်လင့်ခ်များနှင့် ဂိမ်းဆိုင်ရာ မေးခွန်းအားလုံးကို အသေးစိတ် ဖြေကြားကူညီပေးနိုင်ပါတယ်။${socBlock ? `\n\n${socBlock}` : ''}`;
  }

  if (hasImage) {
    return isEn
      ? `I received your image! Please tell me briefly what you want to check (such as a payment receipt, game ID/build, or tournament details), and I will guide you step-by-step right away.`
      : `သင်ပို့လိုက်သော ပုံကို လက်ခံရရှိပါပြီ။\n• ဤပုံသည် **ငွေလွှဲပြေစာ (Slip)** ဖြစ်ပါက ငွေဖြည့်/ဝယ်ယူမှုအကွက်တွင် တိုက်ရိုက်တင်ပေးနိုင်ပါသည်။\n• ဂိမ်း Build / Hero / ပြိုင်ပွဲ သို့မဟုတ် Order အကြောင်း စစ်ဆေးလိုပါက အတိုချုံးရေးပြပေးပါ — **TIVO AI** မှ အသေးစိတ် ရှင်းပြကူညီပေးပါမည်။`;
  }

  // Contact / Social Links / Facebook / TikTok / Telegram query
  if (/(facebook|fb|tiktok|telegram|tg|messenger|youtube|viber|link|contact|ဆက်သွယ်|လင့်|လင့်|ချန်နယ်|page)/i.test(q)) {
    const trnLinks = (ctx.tournaments || []).filter((t) => t.publicLink).map((t) => `• [${t.title}](${t.publicLink})`);
    const parts = [];
    if (socBlock) parts.push(socBlock);
    else parts.push(isEn ? 'Official contact links will appear here as soon as they are updated by TIVO Official.' : 'တရားဝင် ဆိုရှယ်လင့်ခ်များကို TIVO Official မှ ထည့်သွင်းပြီးသည်နှင့် ဤနေရာတွင် တိုက်ရိုက်ပေါ်လာပါမည်။');
    if (trnLinks.length) parts.push(`**${isEn ? 'Tournament Links:' : 'ပြိုင်ပွဲ တရားဝင်လင့်ခ်များ:'}**\n${trnLinks.join('\n')}`);
    return parts.join('\n\n');
  }

  // Prices / Discounts / Games
  if (/(discount|sale|price|cheap|diamond|uc|robux|steam|star|လျှော့|ဈေး|စျေး|စိန်|ဝယ်|โปร|ราคา)/i.test(q)) {
    const deals = (ctx.discountedPackages || []).slice(0, 8);
    const lines = [];
    if (deals.length) {
      lines.push(isEn ? '**Current Discounted Packages:**' : '**လက်ရှိ လျှော့ဈေး (Discount) Package များ:**');
      deals.forEach((d) => lines.push(`• **${d.game}** — ${d.title}: **${d.finalPriceMmk.toLocaleString()} MMK** (-${d.discountPct}% OFF)`));
    }
    if ((ctx.gamesCatalog || []).length) {
      lines.push(isEn ? '\n**Available Store Games:**' : '\n**စတိုးတွင် ဝယ်ယူနိုင်သော ဂိမ်းများ:**');
      ctx.gamesCatalog.slice(0, 8).forEach((g) => {
        const sample = (g.samplePacks || []).slice(0, 2).map((p) => `${p.title} (${p.finalPriceMmk.toLocaleString()} MMK)`).join(', ');
        lines.push(`• **${g.name}**${sample ? `: ${sample}` : ''}`);
      });
    }
    lines.push(isEn ? '\nOpen the **Store** tab to buy with instant delivery.' : '\nအောက်ခြေ **စတိုး** စခရင်တွင် ဂိမ်းရွေး၍ ၂၄ နာရီ တိုက်ရိုက်ဝယ်ယူနိုင်ပါသည်။');
    return lines.join('\n');
  }

  // Tournaments & Registration
  if (/(ပြိုင်ပွဲ|tournament|ဖောင်|register|rule|စည်းကမ်း|ทัวร์นาเมนต์)/i.test(q)) {
    const trns = (ctx.tournaments || []).slice(0, 5);
    const activeTxt = trns.length
      ? trns.map((t) => `• **${t.title}** (${t.game} • ${t.format} • Prize: ${t.prizePool || 'TBA'} • Entry: ${t.entryFeeMmk ? `${Number(t.entryFeeMmk).toLocaleString()} MMK` : 'FREE'})${t.publicLink ? ` — [လင့်ခ်ကြည့်ရန်](${t.publicLink})` : ''}`).join('\n')
      : (isEn ? 'No open tournament right now.' : 'လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။');
    return isEn
      ? `**Active Official Tournaments:**\n${activeTxt}\n\n**How to Register:**\n1. Open **Arena → Tournaments** and tap Register.\n2. Fill Squad Name, Leader Telegram & Phone + Squad Logo.\n3. Add Player IGN/ID and review Official Rules.\n4. Pay via TIVO Card or Bank Slip → Official Telegram Group & Organizer Chat unlock once approved.`
      : `**လက်ရှိ တရားဝင် ပြိုင်ပွဲများ:**\n${activeTxt}\n\n**ပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်နည်း:**\n၁။ အောက်ခြေ **ပွဲစဉ် → ပြိုင်ပွဲများ** မှ **စာရင်းပေးသွင်းမည်** နှိပ်ပါ။\n၂။ Squad နာမည်၊ Leader Telegram/ဖုန်း နှင့် Squad Logo ထည့်ပါ။\n၃။ ကစားသမား IGN / ID များထည့်ပြီး တရားဝင်စည်းကမ်း ဖတ်ရှုပါ။\n၄။ TIVO Card သို့မဟုတ် ဘဏ်လွှဲ Slip ဖြင့် ပေးချေပြီး အတည်ပြုသည်နှင့် **Telegram Group နှင့် ပွဲစီစဉ်သူ Chat** ပွင့်လာပါမည်။`;
  }

  // Wagers / MLBB Heroes / PUBG
  if (/(hero|counter|1v1|5v5|ကြေးပွဲ|wager|pubg|tdm|mlbb|weapon|build)/i.test(q)) {
    const openW = (ctx.openWagers || []).slice(0, 4);
    const wTxt = openW.length
      ? `\n\n**${isEn ? 'Open Wagers Right Now:' : 'လက်ရှိ ဖွင့်ထားသော ကြေးပွဲများ:'}**\n` + openW.map((w) => `• **${w.gameName} ${w.mode}** — ${Number(w.stakeMmk).toLocaleString()} MMK (${w.title})`).join('\n')
      : '';
    return (isEn
      ? `**TIVO Wager Arena (MLBB & PUBG Mobile):**\n• **MLBB:** Search & pick from **134+ official heroes** by role inside **+ Post Wager**, with flexible 1vs1–5vs5 formats.\n• **PUBG Mobile:** 18 official weapons & rooms (M416, AWM, M24, UMP45, DBS, Warehouse TDM, Ruins, Erangel, Livik).\n• **Match Room:** Direct P2P chat, TIVO Card Escrow & bank receipt sharing.`
      : `**TIVO ကြေးပွဲစနစ် (MLBB & PUBG Mobile):**\n• **MLBB:** Hero **၁၃၄+ ကောင်အစုံ** ကို Role ခွဲ/ရှာပြီး 1vs1 မှ 5vs5 ကြိုက်ရာ Format တင်ဆော့နိုင်ပါသည်။\n• **PUBG Mobile:** M416, AWM, M24, UMP45, DBS နှင့် Warehouse / Ruins / Erangel / Livik အခန်း ၁၈ မျိုးအစုံ ရွေးနိုင်ပါသည်။\n• **Match Room:** တိုက်ရိုက်ညှိနှိုင်း Chat နှင့် TIVO Wallet Escrow ကြားခံထိန်းသိမ်းမှု ပါဝင်ပါသည်။`) + wTxt;
  }

  // Wallet / Banks / Exchange Rates
  if (/(wallet|ငွေဖြည့်|bank|ဘဏ်|rate|ငွေလဲ|kbz|wave|aya|krungthai|visa|truemoney|card|balance|လက်ကျန်|เติมเงิน)/i.test(q)) {
    const r = ctx.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
    const bList = (ctx.banks || []).map((b) => `• **${b.name} (${b.currency})**: ${b.accountNumber || '-'} (${b.accountName || 'TIVO'})`).join('\n');
    return isEn
      ? `**Your TIVO Card Balance:** **${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK**\n**Live Exchange Rates:** 1 THB = ${r.thbToMmk} MMK • 1 USD = ${r.usdToMmk} MMK\n\n**Verified Payment Accounts:**\n${bList || 'Open the Wallet tab to view all banks & QR codes.'}`
      : `**သင့် TIVO Card လက်ကျန်ငွေ:** **${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK**\n**လက်ရှိ ငွေလဲနှုန်း:** 1 THB = **${r.thbToMmk} MMK** • 1 USD = **${r.usdToMmk} MMK**\n\n**တရားဝင် ငွေလွှဲဘဏ်များ:**\n${bList || 'အောက်ခြေ ငွေဖြည့် စခရင်တွင် ဘဏ်အားလုံးနှင့် QR Code ကြည့်နိုင်ပါသည်။'}`;
  }

  // Live & Highlights
  if (/(live|highlight|တိုက်ရိုက်|stream|video|ဗီဒီယို)/i.test(q)) {
    const ls = ctx.liveStatus || {};
    const liveMsg = ls.trnLive
      ? `🔴 **ပြိုင်ပွဲ Live လွှင့်နေပါသည်:** ${ls.trnTitle || 'Official Match'}`
      : ls.regLive
        ? `🔴 **တိုက်ရိုက် Live လွှင့်နေပါသည်:** ${ls.regTitle || 'TIVO Live'}`
        : 'လက်ရှိ Live မလွှင့်သေးပါ — တရားဝင် Live စတင်သည်နှင့် **တိုက်ရိုက်** စခရင်တွင် ချက်ချင်းပေါ်လာပါမည်။';
    return `${liveMsg}\n• **Highlights ဗီဒီယို:** ${ls.highlightsCount || 0} ပုဒ်ကို ရက်စွဲနှင့် နာရီအစုံဖြင့် ပြန်ကြည့်နိုင်ပါသည်။`;
  }

  return (isEn
    ? `Hi **${ctx.userName || 'Member'}**! I am **TIVO AI**.\nAsk me anything about **TIVO Gaming Shop**:\n• Store Games, Prices & Active Discounts\n• TIVO Card Wallet, Banks & Exchange Rates\n• Official Tournaments & Registration Steps\n• MLBB (134+ Heroes) & PUBG Mobile Wagers\n• Official Social Contact Links & Live Arena`
    : `မင်္ဂလာပါ **${ctx.userName || 'Member'}**! ကျွန်တော် **TIVO AI** ပါ။\n**TIVO Gaming Shop** နှင့်ပတ်သက်သမျှ အကုန်မေးမြန်းနိုင်ပါတယ်:\n• စတိုး ဂိမ်းဈေးနှုန်းများနှင့် လျှော့ဈေး Package များ\n• TIVO Card ငွေဖြည့်နည်း၊ ဘဏ်အကောင့်နှင့် ငွေလဲနှုန်းများ\n• တရားဝင် ပြိုင်ပွဲများနှင့် ဖောင်တင်နည်းအဆင့်ဆင့်\n• MLBB (Hero ၁၃၄+ ကောင်) & PUBG ကြေးပွဲနှင့် နည်းဗျူဟာများ\n• တရားဝင် ဆက်သွယ်ရန် လင့်ခ်များနှင့် အခြား ဂိမ်းဆိုင်ရာ မေးခွန်းများ`) + (socBlock ? `\n\n${socBlock}` : '');
}

async function generateContextualAiReply({ userText, imageBase64 = '', history = [], page = 'store', userName = 'Member', lang = 'my', ctx = {} }, env) {
  const langLabel = lang === 'th' ? 'Thai' : lang === 'en' ? 'English' : 'Burmese (Myanmar)';
  const dealsStr = (ctx.discountedPackages || []).slice(0, 12).map((d) => `${d.game} ${d.title}: ${d.finalPriceMmk} MMK (-${d.discountPct}%)`).join('; ') || 'Standard official rates';
  const gamesDetailStr = (ctx.gamesCatalog || []).slice(0, 11).map((g) => `${g.name} [${(g.samplePacks || []).slice(0, 3).map((p) => `${p.title}=${p.finalPriceMmk}MMK`).join(', ')}]`).join(' | ');
  const banksStr = (ctx.banks || []).map((b) => `${b.name}(${b.currency}): ${b.accountNumber} (${b.accountName})`).join(' | ') || 'KBZPay, WavePay, AYA Pay, CB Pay, uabpay, Krungthai, TrueMoney, Visa';
  const socialStr = Object.entries(ctx.socialLinks || {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' | ') || 'None set yet';
  const trnStr = (ctx.tournaments || []).slice(0, 6).map((t) => `${t.title} (${t.game}, ${t.format}, Prize:${t.prizePool}, Entry:${t.entryFeeMmk}MMK, Date:${t.eventDate || t.scheduleText || 'TBA'}, Server:${t.serverInfo || 'Official'}${t.publicLink ? `, Link:${t.publicLink}` : ''})`).join(' | ') || 'No active tournament';
  const wgrStr = (ctx.openWagers || []).slice(0, 6).map((w) => `${w.gameName} ${w.mode} ${w.stakeMmk}MMK "${w.title}"${w.directLink ? ` (${w.directLink})` : ''}`).join(' | ') || 'No open wagers right now';
  const ordersStr = (ctx.userOrders || []).slice(0, 5).map((o) => `${o.id}: ${o.gameName} ${o.packageTitle} [${o.status}]`).join('; ') || 'None';

  const sysPrompt = `You are **TIVO AI**, the exclusive, all-capable official AI assistant created specifically by and for **TIVO Gaming Shop**.
STRICT IDENTITY RULES (NEVER VIOLATE):
1. Your ONLY identity is **TIVO AI** (built for TIVO Gaming Shop).
2. NEVER mention, reveal, or admit being ChatGPT, OpenAI, Groq, Meta, Llama, Claude, Gemini, or any external AI model or API key. If asked "Are you ChatGPT / Groq?" or "Who created you?", politely answer that you are **TIVO AI**, the official assistant of TIVO Gaming Shop.
3. Never use the word "Admin" when talking to users; say "TIVO Official" or "TIVO Support Team".
4. Always reply clearly, thoroughly, warmly, and naturally in ${langLabel}. Use clean **bold** headings and bullet points.
5. Whenever sharing any URL (including Official Social Links, Tournament Links, or Wager Links), ALWAYS format them as clickable markdown links like [Facebook Official](https://...) so they render as vibrant blue buttons!
6. You know EVERYTHING inside TIVO Gaming Shop in real time AND can also helpfully answer general gaming, esports, tech, and everyday questions while staying in character as TIVO AI.

LIVE TIVO GAMING SHOP DATABASE (REAL-TIME):
- User: ${userName} | Current Page: ${page} | TIVO Card Balance: ${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK
- User Recent Orders: ${ordersStr}
- Store Games & Sample Prices: ${gamesDetailStr || ctx.gamesText}
- Active Discounts / Flash Sales: ${dealsStr}
- Exchange Rates: 1 THB = ${ctx.exchangeRates?.thbToMmk || 130} MMK | 1 USD = ${ctx.exchangeRates?.usdToMmk || 4500} MMK
- Official Payment Banks: ${banksStr}
- Official Social & Contact Links (Admin-configured): ${socialStr}
- Active Official Tournaments: ${trnStr}
- Open MLBB/PUBG Wagers (${ctx.openWagersCount || 0} total): ${wgrStr}
- Live Arena Status: RegularLive=${Boolean(ctx.liveStatus?.regLive)}, TournamentLive=${Boolean(ctx.liveStatus?.trnLive)}, Highlights=${ctx.liveStatus?.highlightsCount || 0}`;

  const hasImage = Boolean(imageBase64 && String(imageBase64).startsWith('data:image/'));
  const msgs = [{ role: 'system', content: sysPrompt }];
  (history || []).slice(-6).forEach((m) => {
    msgs.push({ role: m.role === 'user' || m.sender === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 500) });
  });

  if (hasImage) {
    msgs.push({
      role: 'user',
      content: [
        { type: 'text', text: String(userText || 'ဤပုံထဲက အချက်အလက်တွေကို အသေးစိတ် ဖတ်ရှုရှင်းပြပေးပါ။').slice(0, 800) },
        { type: 'image_url', image_url: { url: imageBase64 } },
      ],
    });
    const visionModels = [
      process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
      'llama-3.2-11b-vision-preview',
    ];
    for (const vm of visionModels) {
      try {
        const reply = await callEngine(msgs, env, 1100, vm);
        if (reply) return { ok: true, provider: 'tivo-vision', text: sanitizeTivoIdentity(reply) };
      } catch (_) {}
    }
  } else {
    msgs.push({ role: 'user', content: String(userText || '').slice(0, 1000) });
    try {
      const reply = await callEngine(msgs, env, 1100);
      if (reply) return { ok: true, provider: 'tivo-core', text: sanitizeTivoIdentity(reply) };
    } catch (_) {}
  }

  return { ok: true, provider: 'tivo-local', text: sanitizeTivoIdentity(buildSmartLocalReply({ userText, page, lang, ctx, hasImage })) };
}

async function generateAdminDraft({ task, gameKey = 'mlbb', context = '' }, env) {
  const sys = `You are TIVO AI Operations Assistant. Write crisp, ready-to-use Burmese (Myanmar) text with no code blocks.`;
  let prompt = '';
  if (task === 'tournament_rules') {
    prompt = `Write 5 concise, numbered official esports tournament rules in Burmese for ${gameKey.toUpperCase()}. Context: ${context || 'Fair Play, Anti-Cheat, Schedule, Walkover, Result Screenshot'}.`;
  } else if (task === 'notification') {
    prompt = `Write a short 2-sentence promotional Burmese notification for TIVO Gaming Shop about: ${context || 'Diamond & UC Flash Sale and New Official Tournament'}.`;
  } else {
    prompt = `Write a polite, concise Burmese support reply from TIVO Official Support to: "${context}"`;
  }
  try {
    const text = await callEngine([{ role: 'system', content: sys }, { role: 'user', content: prompt }], env, 520);
    if (text) return { ok: true, provider: 'tivo-core', text: sanitizeTivoIdentity(text) };
  } catch (_) {}
  if (task === 'tournament_rules') {
    return {
      ok: true, provider: 'tivo-local',
      text: `၁။ ${gameKey.toUpperCase()} Official Custom Tournament Mode ဖြင့်သာ ယှဉ်ပြိုင်ရမည်။\n၂။ Cheat, Script, Map Hack, Emulator နှင့် Bug Abuse များ လုံးဝတားမြစ်သည်။\n၃။ ပွဲမစမီ ၁၅ မိနစ်အလို Lobby ထဲ ဝင်ရောက်ရမည် (၁၀ မိနစ်နောက်ကျလျှင် Walkover ရှုံးမည်)။\n၄။ ဝင်ကြေးအတည်ပြုပြီးသော အသင်းများထံ Room ID/Pass ကို တိုက်ရိုက်ပေးပို့မည်။\n၅။ ပွဲအပြီး Result Screenshot တင်ပြရမည်ဖြစ်ပြီး TIVO Official ဒိုင်၏ ဆုံးဖြတ်ချက်သာ အတည်ဖြစ်သည်။`,
    };
  }
  if (task === 'notification') {
    return { ok: true, provider: 'tivo-local', text: `TIVO Gaming Shop တွင် ${context || 'အထူးလျှော့ဈေးနှင့် တရားဝင်ပြိုင်ပွဲအသစ်'} ဖွင့်လှစ်ထားပါပြီ! အခုပဲ ဝင်ရောက်စစ်ဆေးလိုက်ပါ။` };
  }
  return { ok: true, provider: 'tivo-local', text: `မင်္ဂလာပါ — TIVO Official Support မှ စစ်ဆေးဆောင်ရွက်ပေးနေပါသည်။ Order ID / Game ID ကို ပေးပို့ထားပေးပါ၊ အမြန်ဆုံး ဖြေရှင်းပေးပါမည်။` };
}

async function generateSupportReply({ userText, imageBase64 = '', history, userName, lang, dbSummary }, env) {
  const res = await generateContextualAiReply({
    userText, imageBase64, history, page: 'support', userName, lang,
    ctx: {
      gamesText: dbSummary?.games || '',
      exchangeRates: dbSummary?.exchangeRates,
      tournaments: dbSummary?.tournaments || [],
      discountedPackages: dbSummary?.discountedPackages || [],
      socialLinks: dbSummary?.socialLinks || {},
    },
  }, env);
  return { ok: res.provider === 'tivo-core' || res.provider === 'tivo-vision', text: res.text };
}

async function testGroqConnection(env) {
  try { return { ok: true, reply: await callEngine([{ role: 'user', content: 'Reply OK' }], env, 30), model: 'TIVO AI Engine' }; }
  catch (e) { return { ok: false, error: e.message }; }
}

module.exports = { generateSupportReply, generateContextualAiReply, generateAdminDraft, testGroqConnection };
