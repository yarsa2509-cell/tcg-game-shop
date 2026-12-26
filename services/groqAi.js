async function callGroq(messages, env, maxTokens = 520) {
  const apiKey = String(env.groqApiKey || '').trim();
  const model = String(env.groqModel || 'llama-3.3-70b-versatile').trim();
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

function buildSmartLocalReply({ userText, page, lang, ctx }) {
  const q = String(userText || '').toLowerCase();
  const isEn = lang === 'en';
  const isTh = lang === 'th';

  if (q.includes('discount') || q.includes('လျှော့') || q.includes('ဈေး') || q.includes('cheap') || q.includes('sale') || q.includes('โปร')) {
    const deals = (ctx.discountedPackages || []).slice(0, 6);
    if (deals.length) {
      const listTxt = deals.map((d) => `• ${d.game}: ${d.title} — ${d.finalPriceMmk.toLocaleString()} MMK (-${d.discountPct}%)`).join('\n');
      return isEn ? `Active discounted packs:\n${listTxt}` : isTh ? `แพ็กเกจลดราคาตอนนี้:\n${listTxt}` : `လက်ရှိ လျှော့ဈေးရှိသော Package များ:\n${listTxt}`;
    }
    return isEn ? `All official store packages (${ctx.gamesText}) are live at updated official rates.` : `စတိုးတွင် ${ctx.gamesText} ဂိမ်းအားလုံး၏ တရားဝင်ဈေးနှုန်းများကို တိုက်ရိုက်ဝယ်ယူနိုင်ပါသည်။`;
  }

  if (q.includes('ပြိုင်ပွဲ') || q.includes('tournament') || q.includes('ဖောင်') || q.includes('register') || q.includes('ทัวร์นาเมนต์')) {
    const trns = (ctx.tournaments || []).slice(0, 3);
    const activeTxt = trns.length
      ? trns.map((t) => `• ${t.title} (${t.game} • ${t.format} • Prize: ${t.prizePool || 'TBA'})`).join('\n')
      : (isEn ? 'No open tournament right now.' : 'လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။');
    return isEn
      ? `Active Tournaments:\n${activeTxt}\n\nSteps to Register:\n1. Open Arena -> Tournaments & tap Register\n2. Fill Squad Name, Leader Telegram & Phone\n3. Add Player IGN/ID & accept Official Rules\n4. Pay via TIVO Card or Bank Slip -> Official Organizer Chat unlocks after approval.`
      : `လက်ရှိ ပြိုင်ပွဲများ:\n${activeTxt}\n\nပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်နည်း:\n၁။ "ပွဲစဉ်" → "ပြိုင်ပွဲ" မှ စာရင်းပေးသွင်းမည် နှိပ်ပါ\n၂။ Squad နာမည်၊ Leader Telegram နှင့် ဖုန်းနံပါတ် ဖြည့်ပါ\n၃။ ကစားသမား IGN / ID များထည့်ပြီး စည်းကမ်းချက်ဖတ်ပါ\n၄။ ငွေပေးချေပြီး အတည်ပြုသည်နှင့် Group Link နှင့် ပွဲစီစဉ်သူ Chat ပွင့်လာပါမည်။`;
  }

  if (q.includes('hero') || q.includes('counter') || q.includes('1v1') || q.includes('ကြေးပွဲ') || q.includes('wager') || q.includes('pubg') || q.includes('tdm')) {
    return isEn
      ? `Wager Arena Tips (MLBB & PUBG Mobile):\n• MLBB: All 134+ official heroes are searchable by name & role inside "+ Post Wager".\n• PUBG: Choose from 18 official weapons & rooms (M416, UMP45, DBS, M24, Warehouse, Ruins, Erangel, Livik).\n• Use TIVO Wallet Escrow in Match Room for safe stakes.`
      : `MLBB & PUBG ကြေးပွဲ အကြံပြုချက်:\n• MLBB: Hero ၁၃၄+ ကောင်အစုံကို Role ခွဲ/ရှာပြီး "+ ကြေးပွဲတင်မည်" တွင် ရွေးတင်နိုင်ပါသည်။\n• PUBG: Warehouse/Ruins TDM, Erangel/Livik နှင့် M416, AWM, M24, UMP45, DBS လက်နက် ၁၈ မျိုးအစုံ ရွေးနိုင်ပါသည်။\n• ကြေးငွေလုံခြုံစေရန် Match Room ထဲက TIVO Escrow ကို သုံးပါ။`;
  }

  if (q.includes('wallet') || q.includes('ငွေဖြည့်') || q.includes('bank') || q.includes('rate') || q.includes('ငွေလဲ') || q.includes('เติมเงิน')) {
    const r = ctx.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
    return isEn
      ? `TIVO Card Top-Up:\n• Open Wallet tab -> MMK (KBZPay, WavePay, AYA, CB, uabpay), THB (Krungthai, TrueMoney), or USD (Visa).\n• Live Rates: 1 THB = ${r.thbToMmk} MMK | 1 USD = ${r.usdToMmk} MMK.`
      : `TIVO Card ငွေဖြည့်နည်း:\n• "ငွေဖြည့်" စခရင်တွင် မြန်မာဘဏ် (MMK)၊ ထိုင်းဘဏ် (THB) သို့မဟုတ် Visa (USD) ရွေးပါ။\n• ငွေလဲနှုန်း: 1 THB = ${r.thbToMmk} MMK • 1 USD = ${r.usdToMmk} MMK\n• Txn ID နှင့် Slip တင်ပြီးသည်နှင့် စစ်ဆေးဖြည့်သွင်းပေးပါသည်။`;
  }

  if (q.includes('live') || q.includes('highlight') || q.includes('တိုက်ရိုက်')) {
    return isEn
      ? `Official Tournament Live & Highlights appear automatically in the Live tab with real-time chat and date/time replays.`
      : `တရားဝင် Live နှင့် ပြိုင်ပွဲ Live များကို "တိုက်ရိုက်" စခရင်တွင် ကြည့်ရှုနိုင်ပြီး ပွဲပြီးပါက Highlights တွင် ရက်စွဲ/နာရီအစုံဖြင့် ပြန်ကြည့်နိုင်ပါသည်။`;
  }

  return isEn
    ? `Hi ${ctx.userName || 'Member'}! Ask TIVO AI about game top-up discounts, TIVO Card top-ups, Tournament registration, or MLBB/PUBG Wager hero tips.`
    : isTh
      ? `สวัสดีคุณ ${ctx.userName || 'Member'}! สอบถาม TIVO AI เรื่องส่วนลดเติมเกม การเติมเงิน ทัวร์นาเมนต์ หรือฮีโร่ MLBB/PUBG ได้เลยครับ`
      : `မင်္ဂလာပါ ${ctx.userName || 'Member'}! TIVO AI မှ ကူညီပေးပါမယ်။ လျှော့ဈေး Package များ၊ ငွေဖြည့်နည်း၊ ပြိုင်ပွဲဖောင်တင်နည်းနှင့် MLBB/PUBG Hero အကြံပြုချက်များကို မေးနိုင်ပါသည်။`;
}

async function generateContextualAiReply({ userText, history = [], page = 'store', userName = 'Member', lang = 'my', ctx = {} }, env) {
  const langLabel = lang === 'th' ? 'Thai' : lang === 'en' ? 'English' : 'Burmese (Myanmar)';
  const dealsStr = (ctx.discountedPackages || []).slice(0, 8).map((d) => `${d.game} ${d.title}: ${d.finalPriceMmk} MMK (${d.discountPct}% off)`).join('; ') || 'Standard official rates';
  const trnStr = (ctx.tournaments || []).slice(0, 5).map((t) => `${t.title} (${t.game}, ${t.format}, Prize: ${t.prizePool}, Entry: ${t.entryFeeMmk} MMK, Date: ${t.eventDate || t.scheduleText || 'TBA'})`).join('; ') || 'No active tournament';
  const sysPrompt = `You are TIVO Gaming Shop Official AI Assistant (v17.1). Reply clearly, concisely, and helpfully in ${langLabel}.
Current page: ${page}. User: ${userName}. Wallet: ${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK.
Games: ${ctx.gamesText || 'MLBB, PUBG Mobile, Free Fire, HOK, Genshin, CODM, Valorant, Roblox, Steam, Telegram, Google Play'}.
Sale/Discounts: ${dealsStr}.
Rates: 1 THB = ${ctx.exchangeRates?.thbToMmk || 130} MMK, 1 USD = ${ctx.exchangeRates?.usdToMmk || 4500} MMK.
Tournaments: ${trnStr}.
Open Wagers: ${ctx.openWagersCount || 0} (MLBB 134+ heroes & PUBG Mobile 18 weapons/rooms).
Never use the word "Admin" to users; say "TIVO Official" or "TIVO Support Team".`;

  const msgs = [{ role: 'system', content: sysPrompt }];
  (history || []).slice(-6).forEach((m) => msgs.push({ role: m.role === 'user' || m.sender === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 400) }));
  msgs.push({ role: 'user', content: String(userText || '').slice(0, 600) });

  try {
    const reply = await callGroq(msgs, env, 520);
    if (reply) return { ok: true, provider: 'groq', text: reply };
  } catch (_) {}
  return { ok: true, provider: 'smart_local', text: buildSmartLocalReply({ userText, page, lang, ctx }) };
}

async function generateAdminDraft({ task, gameKey = 'mlbb', context = '' }, env) {
  const sys = `You are TIVO Gaming Shop Admin AI Copilot. Write crisp, ready-to-use Burmese (Myanmar) text with no code blocks or filler.`;
  let prompt = '';
  if (task === 'tournament_rules') {
    prompt = `Write 5 concise, numbered official esports tournament rules in Burmese for ${gameKey.toUpperCase()}. Context: ${context || 'Fair Play, Anti-Cheat, Schedule, Walkover, Result Screenshot'}.`;
  } else if (task === 'notification') {
    prompt = `Write a short 2-sentence promotional Burmese notification for TIVO Gaming Shop about: ${context || 'Diamond & UC Flash Sale and New Official Tournament'}.`;
  } else {
    prompt = `Write a polite, concise Burmese support reply from TIVO Official Support to: "${context}"`;
  }
  try {
    const text = await callGroq([{ role: 'system', content: sys }, { role: 'user', content: prompt }], env, 480);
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

async function generateSupportReply({ userText, history, userName, lang, dbSummary }, env) {
  const res = await generateContextualAiReply({
    userText, history, page: 'support', userName, lang,
    ctx: { gamesText: dbSummary?.games || '', exchangeRates: dbSummary?.exchangeRates, tournaments: dbSummary?.tournaments || [], discountedPackages: dbSummary?.discountedPackages || [] },
  }, env);
  return { ok: res.provider === 'groq', text: res.text };
}

async function testGroqConnection(env) {
  try { return { ok: true, reply: await callGroq([{ role: 'user', content: 'Reply OK' }], env, 30), model: env.groqModel || 'llama-3.3-70b-versatile' }; }
  catch (e) { return { ok: false, error: e.message }; }
}

module.exports = { generateSupportReply, generateContextualAiReply, generateAdminDraft, testGroqConnection };
