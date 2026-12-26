async function callGroq(messages, env, maxTokens = 1024, overrideModel = '') {
  const apiKey = String(env.groqApiKey || '').trim();
  const model = String(overrideModel || env.groqModel || 'llama-3.3-70b-versatile').trim();
  if (!apiKey) throw new Error('GROQ_API_KEY missing');
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.45, max_tokens: maxTokens }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Groq HTTP ${res.status}`);
  return data.choices?.[0]?.message?.content?.trim() || '';
}

function buildSmartLocalReply({ userText, page, lang, ctx, hasImage = false }) {
  const q = String(userText || '').toLowerCase();
  const isEn = lang === 'en';
  const isTh = lang === 'th';

  if (hasImage) {
    return isEn
      ? `I received your image! To enable full live Vision AI image reading (reading receipts, game builds, screenshots & text automatically), please ensure GROQ_API_KEY is active in your server environment. Meanwhile, tell me what is in the screenshot (e.g. Order ID, Payment Slip, MLBB Hero, or Tournament Form) and I will give you exact step-by-step guidance.`
      : isTh
        ? `ได้รับรูปภาพของคุณแล้วครับ! หากต้องการให้ Vision AI อ่านรายละเอียดจากรูปภาพโดยตรง (สลิป, หน้าจอเกม, หรือข้อความ) กรุณาตรวจสอบว่าได้ตั้งค่า GROQ_API_KEY บนเซิร์ฟเวอร์แล้ว หรือพิมพ์รายละเอียดเพิ่มเติมเพื่อให้ผมช่วยแนะนำได้ทันทีครับ`
        : `သင်ပို့လိုက်သော ပုံကို လက်ခံရရှိပါပြီ။\n\n• **Vision AI အလိုအလျောက် ပုံဖတ်စနစ်** အပြည့်အဝ အလုပ်လုပ်ရန် Render Environment တွင် ` + '`GROQ_API_KEY`' + ` ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်။\n• ဤပုံသည် **ငွေလွှဲပြေစာ (Slip)** ဖြစ်ပါက ငွေဖြည့်/ဝယ်ယူမှုအကွက်တွင် တိုက်ရိုက်တင်ပေးနိုင်ပြီး၊ **ဂိမ်း/ပြိုင်ပွဲအကြောင်း** မေးလိုပါက အသေးစိတ်ထပ်မံမေးမြန်းနိုင်ပါသည်။`;
  }

  if (q.includes('discount') || q.includes('လျှော့') || q.includes('ဈေး') || q.includes('cheap') || q.includes('sale') || q.includes('โปร')) {
    const deals = (ctx.discountedPackages || []).slice(0, 8);
    if (deals.length) {
      const listTxt = deals.map((d) => `• **${d.game}** — ${d.title}: **${d.finalPriceMmk.toLocaleString()} MMK** (-${d.discountPct}% OFF)`).join('\n');
      return isEn ? `**Active Discounted Packages:**\n${listTxt}` : `**လက်ရှိ လျှော့ဈေး (Discount) ရှိသော Package များ:**\n${listTxt}\n\nစတိုးစာမျက်နှာတွင် နှိပ်ပြီး ချက်ချင်းဝယ်ယူနိုင်ပါသည်။`;
    }
    return isEn ? `All official packages (${ctx.gamesText}) are live in the Store at current official rates.` : `စတိုးတွင် **${ctx.gamesText}** ဂိမ်းအားလုံး၏ တရားဝင်ဈေးနှုန်းများကို ၂၄ နာရီ တိုက်ရိုက်ဝယ်ယူနိုင်ပါသည်။`;
  }

  if (q.includes('ပြိုင်ပွဲ') || q.includes('tournament') || q.includes('ဖောင်') || q.includes('register') || q.includes('ทัวร์นาเมนต์')) {
    const trns = (ctx.tournaments || []).slice(0, 4);
    const activeTxt = trns.length
      ? trns.map((t) => `• **${t.title}** (${t.game} • ${t.format} • Prize: ${t.prizePool || 'TBA'})`).join('\n')
      : (isEn ? 'No open tournament right now.' : 'လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။');
    return isEn
      ? `**Active Tournaments:**\n${activeTxt}\n\n**Step-by-Step Registration:**\n1. Open **Arena → Tournaments** and tap Register.\n2. Fill Squad Name, Leader Telegram & Phone + optional Squad Logo.\n3. Add Player IGNs & Game IDs and review the Official Rules.\n4. Pay via **TIVO Card** or **Bank Transfer (KBZPay/WavePay/AYA/Krungthai/Visa)** with Slip -> Once approved, Official Organizer Chat & Group Links unlock automatically.`
      : `**လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲများ:**\n${activeTxt}\n\n**ပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်သွင်းနည်း:**\n၁။ အောက်ခြေ **ပွဲစဉ် → ပြိုင်ပွဲများ** မှ **ပြိုင်ပွဲ စာရင်းပေးသွင်းမည်** ကို နှိပ်ပါ။\n၂။ Squad နာမည်၊ Leader Telegram/ဖုန်း နှင့် Squad Logo ပုံ (Preview မြင်နိုင်) ထည့်ပါ။\n၃။ ကစားသမား IGN နှင့် Game ID များထည့်ပြီး တရားဝင်စည်းကမ်းများကို စစ်ဆေးပါ။\n၄။ **TIVO Card** သို့မဟုတ် **ဘဏ်လွှဲ Slip** (MMK/THB/USD ဘဏ်ကတ်များအစုံ) ဖြင့် ပေးချေပြီး အတည်ပြုသည်နှင့် **Official Group Link နှင့် ပွဲစီစဉ်သူ Chat** ပွင့်လာပါမည်။`;
  }

  if (q.includes('hero') || q.includes('counter') || q.includes('1v1') || q.includes('ကြေးပွဲ') || q.includes('wager') || q.includes('pubg') || q.includes('tdm')) {
    return isEn
      ? `**MLBB & PUBG Wager Arena Guide:**\n• **MLBB (134+ Official Heroes):** Filter by Role (Assassin, Fighter, Marksman, Mage, Tank, Support) or search any hero inside **+ Post Wager**.\n• **PUBG Mobile (18 Weapons & Rooms):** Pick M416, AWM, M24, UMP45, DBS, Warehouse TDM, Ruins, Erangel, Livik.\n• **Safe Payment:** Use **TIVO Wallet Escrow** inside the Match Room so funds stay protected.`
      : `**MLBB & PUBG ကြေးပွဲ အသေးစိတ်လမ်းညွှန်:**\n• **MLBB (Hero ၁၃၄+ ကောင်အစုံ):** Role ခွဲ၍ဖြစ်စေ၊ နာမည်ရိုက်ရှာ၍ဖြစ်စေ ကိုယ်ဆော့မည့် Hero နှင့် Format (1vs1 – 5vs5) ရွေးတင်နိုင်ပါသည်။\n• **PUBG Mobile (လက်နက်နှင့် Room ၁၈ မျိုး):** Warehouse / Ruins TDM, Erangel / Livik နှင့် M416, AWM, M24, UMP45, DBS ကြိုက်ရာရွေးဆော့နိုင်ပါသည်။\n• **လုံခြုံသော ငွေရှင်းစနစ်:** Match Room ထဲတွင် တိုက်ရိုက်စာပို့ညှိနှိုင်းပြီး **TIVO Escrow ကြားခံ** သို့မဟုတ် တိုက်ရိုက်ငွေရှင်းစနစ် အသုံးပြုနိုင်ပါသည်။`;
  }

  if (q.includes('wallet') || q.includes('ငွေဖြည့်') || q.includes('bank') || q.includes('rate') || q.includes('ငွေလဲ') || q.includes('เติมเงิน')) {
    const r = ctx.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
    return isEn
      ? `**TIVO Card Top-Up Guide:**\n• Open the **Wallet** tab -> choose MMK (KBZPay, WavePay, AYA, CB, uabpay), THB (Krungthai, TrueMoney), or USD (Visa).\n• **Live Rates:** 1 THB = ${r.thbToMmk} MMK | 1 USD = ${r.usdToMmk} MMK.`
      : `**TIVO Card ငွေဖြည့်နည်း:**\n• အောက်ခြေ **ငွေဖြည့်** စခရင်တွင် မြန်မာဘဏ် (MMK)၊ ထိုင်းဘဏ် (THB) သို့မဟုတ် Visa Card (USD) ရွေးချယ်ပါ။\n• **လက်ရှိငွေလဲနှုန်း:** 1 THB = **${r.thbToMmk} MMK** • 1 USD = **${r.usdToMmk} MMK**\n• ဘဏ်အကောင့် Copy ကူး၍ ငွေလွှဲပြီး Txn ID နှင့် Slip ပုံတင်လိုက်ပါက စစ်ဆေးဖြည့်သွင်းပေးပါသည်။`;
  }

  return isEn
    ? `Hi **${ctx.userName || 'Member'}**! I'm **TIVO AI** (with Image Reading).\nYou can upload any screenshot or ask detailed questions about:\n• Game Top-Up Prices & Discounts\n• MLBB Hero Counters, Builds & 1v1 Strategy\n• PUBG Mobile TDM/Room Tips\n• Tournament Registration & TIVO Wallet Top-Ups`
    : isTh
      ? `สวัสดีคุณ **${ctx.userName || 'Member'}**! ฉันคือ **TIVO AI** (อ่านรูปภาพได้)\nส่งรูปภาพหรือสอบถามรายละเอียดเรื่องราคาเติมเกม, ฮีโร่ MLBB, PUBG, การลงแข่งทัวร์นาเมนต์ และการเติมเงินได้เลยครับ`
      : `မင်္ဂလာပါ **${ctx.userName || 'Member'}**! ကျွန်တော်က **TIVO AI** ပါ — ChatGPT လို ပုံတင်ပြီး ဖတ်ခိုင်းနိုင်သလို အသေးစိတ် မေးမြန်းနိုင်ပါတယ်:\n• စိန်/UC လျှော့ဈေးနှင့် ငွေလဲနှုန်းများ\n• MLBB Hero Counter / Build / 1v1 နည်းဗျူဟာများ\n• PUBG Mobile လက်နက်နှင့် Room စည်းကမ်းများ\n• ပြိုင်ပွဲဖောင်တင်နည်းနှင့် TIVO Card ငွေဖြည့်နည်းများ`;
}

async function generateContextualAiReply({ userText, imageBase64 = '', history = [], page = 'store', userName = 'Member', lang = 'my', ctx = {} }, env) {
  const langLabel = lang === 'th' ? 'Thai' : lang === 'en' ? 'English' : 'Burmese (Myanmar)';
  const dealsStr = (ctx.discountedPackages || []).slice(0, 10).map((d) => `${d.game} ${d.title}: ${d.finalPriceMmk} MMK (${d.discountPct}% off)`).join('; ') || 'Standard official rates';
  const trnStr = (ctx.tournaments || []).slice(0, 5).map((t) => `${t.title} (${t.game}, ${t.format}, Prize: ${t.prizePool}, Entry: ${t.entryFeeMmk} MMK, Date: ${t.eventDate || t.scheduleText || 'TBA'})`).join('; ') || 'No active tournament';

  const sysPrompt = `You are TIVO AI — an expert, world-class AI assistant built into TIVO Gaming Shop (like ChatGPT for esports & top-ups).
Always give clear, well-structured, detailed, and genuinely helpful answers in ${langLabel}. Use bullet points and **bold** headings when helpful.
You can analyze uploaded screenshots/photos (payment slips, MLBB drafts/builds/stats, PUBG loadouts, error screens, tournament posters) in detail and answer any general gaming, tech, or store question accurately.
Live Store Context:
- Current user page: ${page} | User: ${userName} | TIVO Card Balance: ${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK
- Games: ${ctx.gamesText || 'MLBB, PUBG Mobile, Free Fire, HOK, Genshin, CODM, Valorant, Roblox, Steam, Telegram, Google Play'}
- Active Discounts: ${dealsStr}
- Exchange Rates: 1 THB = ${ctx.exchangeRates?.thbToMmk || 130} MMK | 1 USD = ${ctx.exchangeRates?.usdToMmk || 4500} MMK
- Active Tournaments: ${trnStr}
- Open Wagers: ${ctx.openWagersCount || 0} (MLBB 134+ heroes & PUBG Mobile 18 weapons/rooms)
Never say the word "Admin" to users; always refer to "TIVO Official" or "TIVO Support Team".`;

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
        const reply = await callGroq(msgs, env, 1024, vm);
        if (reply) return { ok: true, provider: `groq-vision:${vm}`, text: reply };
      } catch (_) {}
    }
  } else {
    msgs.push({ role: 'user', content: String(userText || '').slice(0, 1000) });
    try {
      const reply = await callGroq(msgs, env, 1024);
      if (reply) return { ok: true, provider: 'groq', text: reply };
    } catch (_) {}
  }

  return { ok: true, provider: 'smart_local', text: buildSmartLocalReply({ userText, page, lang, ctx, hasImage }) };
}

async function generateAdminDraft({ task, gameKey = 'mlbb', context = '' }, env) {
  const sys = `You are TIVO Gaming Shop Admin AI Copilot. Write crisp, ready-to-use Burmese (Myanmar) text with no code fences.`;
  let prompt = '';
  if (task === 'tournament_rules') {
    prompt = `Write 5 concise, numbered official esports tournament rules in Burmese for ${gameKey.toUpperCase()}. Context: ${context || 'Fair Play, Anti-Cheat, Schedule, Walkover, Result Screenshot'}.`;
  } else if (task === 'notification') {
    prompt = `Write a short 2-sentence promotional Burmese notification for TIVO Gaming Shop about: ${context || 'Diamond & UC Flash Sale and New Official Tournament'}.`;
  } else {
    prompt = `Write a polite, concise Burmese support reply from TIVO Official Support to: "${context}"`;
  }
  try {
    const text = await callGroq([{ role: 'system', content: sys }, { role: 'user', content: prompt }], env, 520);
    if (text) return { ok: true, provider: 'groq', text };
  } catch (_) {}
  if (task === 'tournament_rules') {
    return {
      ok: true, provider: 'smart_local',
      text: `၁။ ${gameKey.toUpperCase()} Official Custom Tournament Mode ဖြင့်သာ ယှဉ်ပြိုင်ရမည်။\n၂။ Cheat, Script, Map Hack, Emulator နှင့် Bug Abuse များ လုံးဝတားမြစ်သည်။\n၃။ ပွဲမစမီ ၁၅ မိနစ်အလို Lobby ထဲ ဝင်ရောက်ရမည် (၁၀ မိနစ်နောက်ကျလျှင် Walkover ရှုံးမည်)။\n၄။ ဝင်ကြေးအတည်ပြုပြီးသော အသင်းများထံ Room ID/Pass ကို တိုက်ရိုက်ပေးပို့မည်။\n၅။ ပွဲအပြီး Result Screenshot တင်ပြရမည်ဖြစ်ပြီး TIVO Official ဒိုင်၏ ဆုံးဖြတ်ချက်သာ အတည်ဖြစ်သည်။`,
    };
  }
  if (task === 'notification') {
    return { ok: true, provider: 'smart_local', text: `TIVO Gaming Shop တွင် ${context || 'အထူးလျှော့ဈေးနှင့် တရားဝင်ပြိုင်ပွဲအသစ်'} ဖွင့်လှစ်ထားပါပြီ! အခုပဲ ဝင်ရောက်စစ်ဆေးလိုက်ပါ။` };
  }
  return { ok: true, provider: 'smart_local', text: `မင်္ဂလာပါ — TIVO Official Support မှ စစ်ဆေးဆောင်ရွက်ပေးနေပါသည်။ Order ID / Game ID ကို ပေးပို့ထားပေးပါ၊ အမြန်ဆုံး ဖြေရှင်းပေးပါမည်။` };
}

async function generateSupportReply({ userText, imageBase64 = '', history, userName, lang, dbSummary }, env) {
  const res = await generateContextualAiReply({
    userText, imageBase64, history, page: 'support', userName, lang,
    ctx: { gamesText: dbSummary?.games || '', exchangeRates: dbSummary?.exchangeRates, tournaments: dbSummary?.tournaments || [], discountedPackages: dbSummary?.discountedPackages || [] },
  }, env);
  return { ok: res.provider.startsWith('groq'), text: res.text };
}

async function testGroqConnection(env) {
  try { return { ok: true, reply: await callGroq([{ role: 'user', content: 'Reply OK' }], env, 30), model: env.groqModel || 'llama-3.3-70b-versatile' }; }
  catch (e) { return { ok: false, error: e.message }; }
}

module.exports = { generateSupportReply, generateContextualAiReply, generateAdminDraft, testGroqConnection };
