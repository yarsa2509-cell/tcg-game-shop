
function cleanAiOutputText(raw) {
  let s = String(raw || '').trim();
  // Strip raw markdown asterisks/stars & heading hashes so UI and Voice TTS stay 100% clean!
  s = s.replace(/\*\*(.*?)\*\*/g, '$1');
  s = s.replace(/__(.*?)__/g, '$1');
  s = s.replace(/^\s*[\*\-]\s+/gm, '• ');
  s = s.replace(/^\s*#{1,6}\s+/gm, '');
  s = s.replace(/\*/g, '');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}


const _webPageCache = new Map();

function isSafeExternalUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (!['http:', 'https:'].includes(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return false;
    if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|169\.254\.|::1|fc|fd)/.test(h)) return false;
    return true;
  } catch (_) {
    return false;
  }
}

async function fetchExternalWebContext(userText) {
  const m = String(userText || '').match(/https?:\/\/[^\s"'<>()]+/i);
  if (!m) return '';
  const url = m[0].replace(/[.,;:!?]+$/, '');
  if (!isSafeExternalUrl(url)) return '';
  const cached = _webPageCache.get(url);
  if (cached && Date.now() - cached.ts < 5 * 60 * 1000) return cached.text;
  try {
    const ctrl = new AbortController();
    const tmr = setTimeout(() => ctrl.abort(), 5500);
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'TIVO-AI-WebReader/36.0 (+https://tcg-game-shop.onrender.com)', Accept: 'text/html,text/plain;q=0.9' },
    });
    clearTimeout(tmr);
    if (!res.ok) return '';
    const html = (await res.text()).slice(0, 60000);
    const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descM = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    const plain = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2400);
    const summary = `[EXTERNAL WEBPAGE READ BY TIVO AI]\nURL: ${url}\nTitle: ${(titleM?.[1] || '').replace(/\s+/g, ' ').trim()}\nDescription: ${(descM?.[1] || '').trim()}\nContent Excerpt: ${plain}`;
    _webPageCache.set(url, { ts: Date.now(), text: summary });
    if (_webPageCache.size > 40) _webPageCache.delete(_webPageCache.keys().next().value);
    return summary;
  } catch (_) {
    return '';
  }
}

let _cachedWorkingModel = '';
let _cachedVisionModel = '';

async function discoverGroqModels(apiKey) {
  const r = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { text: '', vision: '' };
  const ids = (d.data || []).map((m) => String(m.id || '')).filter((id) => id && !/(whisper|tts|guard|orpheus|playai|embed|rerank)/i.test(id));
  const textPrefs = [
    'openai/gpt-oss-120b',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'llama-3.3-70b-versatile',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'openai/gpt-oss-20b',
    'qwen/qwen3-32b',
    'llama-3.1-8b-instant',
    'gemma2-9b-it',
    'mixtral-8x7b-32768',
  ];
  const visionPrefs = [
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'llama-3.2-90b-vision-preview',
    'llama-3.2-11b-vision-preview',
  ];
  const text = textPrefs.find((p) => ids.includes(p)) || ids[0] || '';
  const vision = visionPrefs.find((p) => ids.includes(p)) || ids.find((id) => /vision|scout|maverick/i.test(id)) || '';
  if (text) _cachedWorkingModel = text;
  if (vision) _cachedVisionModel = vision;
  return { text, vision, all: ids };
}

async function callGeminiNative(messages, apiKey, maxTokens = 1150) {
  const parts = [];
  for (const m of messages) {
    const roleTag = m.role === 'system' ? '[System]' : m.role === 'assistant' ? '[TIVO AI]' : '[User]';
    if (typeof m.content === 'string') {
      parts.push({ text: `${roleTag}
${m.content}` });
    } else if (Array.isArray(m.content)) {
      for (const item of m.content) {
        if (item.type === 'text' && item.text) parts.push({ text: `${roleTag}
${item.text}` });
        if (item.type === 'image_url' && item.image_url?.url) {
          const match = String(item.image_url.url).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
        }
      }
    }
  }
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastErr = 'Gemini API error';
  for (const gm of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { maxOutputTokens: maxTokens, temperature: 0.45 } }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      const txt = d.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (txt) { _cachedWorkingModel = gm; return txt; }
    } else {
      lastErr = d.error?.message || `Gemini HTTP ${r.status}`;
    }
  }
  throw new Error(lastErr);
}

async function callEngine(messages, env, maxTokens = 1150, overrideModel = '') {
  const apiKey = String(env.groqApiKey || process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY || '').trim();
  if (!apiKey) throw new Error('ENGINE_KEY_MISSING');

  if (apiKey.startsWith('AIza')) {
    return callGeminiNative(messages, apiKey, maxTokens);
  }

  const isOpenRouter = apiKey.startsWith('sk-or-');
  const baseUrl = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.groq.com/openai/v1/chat/completions';

  const isVisionReq = messages.some((m) => Array.isArray(m.content));
  let model = String(
    overrideModel
    || (isVisionReq ? _cachedVisionModel : _cachedWorkingModel)
    || (isOpenRouter ? 'google/gemini-2.0-flash-001' : (env.groqModel || 'llama-3.3-70b-versatile'))
  ).trim();

  const attempt = async (m) => {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(isOpenRouter ? { 'HTTP-Referer': 'https://tcg-game-shop.onrender.com', 'X-Title': 'TIVO SHOP' } : {}),
      },
      body: JSON.stringify({ model: m, messages, temperature: 0.45, max_tokens: maxTokens }),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  };

  let out = await attempt(model);
  if (!out.ok && !isOpenRouter && /(does not exist|not have access|decommissioned|not found|invalid_request|model_not_found)/i.test(String(out.data?.error?.message || ''))) {
    _cachedWorkingModel = '';
    const found = await discoverGroqModels(apiKey);
    const fallbackModel = isVisionReq ? (found.vision || found.text) : found.text;
    if (fallbackModel && fallbackModel !== model) {
      model = fallbackModel;
      out = await attempt(model);
    }
  }

  if (!out.ok) throw new Error(out.data?.error?.message || `HTTP ${out.status}`);
  if (!isVisionReq) _cachedWorkingModel = model;
  return out.data?.choices?.[0]?.message?.content?.trim() || '';
}

function sanitizeTivoIdentity(text) {
  let out = String(text || '');
  out = out.replace(/\b(OpenAI|Groq|Meta\s*AI|Llama[\s\-\d\.]*[a-zA-Z]*|Anthropic|GROQ_API_KEY)\b/gi, 'TIVO AI');
  out = out.replace(/TIVO AI\s+TIVO AI/gi, 'TIVO AI');
  return out.trim();
}

function formatSocialLinksBlock(socialLinks = {}, lang = 'my') {
  const defs = [
    ['facebook', 'Facebook'],
    ['tiktok', 'TikTok'],
    ['telegram', 'Telegram'],
    ['messenger', 'Messenger'],
    ['youtube', 'YouTube'],
    ['viber', 'Viber'],
  ];
  const lines = defs
    .filter(([k]) => socialLinks && socialLinks[k] && String(socialLinks[k]).trim())
    .map(([k, lbl]) => `• [${lbl}](${String(socialLinks[k]).trim()})`);
  if (!lines.length) return '';
  const head = lang === 'en' ? '**Official Channels:**' : lang === 'th' ? '**ช่องทางทางการ:**' : '**တရားဝင် ဆက်သွယ်ရန်:**';
  return `${head}\n${lines.join('\n')}`;
}

function buildSmartLocalReply({ userText, page, lang, ctx, hasImage = false }) {
  const q = String(userText || '').toLowerCase();
  const isEn = lang === 'en';
  const socBlock = formatSocialLinksBlock(ctx.socialLinks, lang);

  if (page === 'studio') {
    if (/(camera|ကင်မရာ|bg|background|နောက်ခံ|chroma|green|blur)/i.test(q)) {
      return isEn
        ? 'In TIVO STUDIO, open the Sources screen to switch Front/Rear 1080p HD cameras, enable Studio Portrait Blur, or activate Green/Blue Screen Chroma Key background removal with custom virtual backgrounds.'
        : 'TIVO STUDIO ၏ Sources စခရင်တွင် ရှေ့/နောက် 1080p HD ကင်မရာပြောင်းခြင်း၊ Studio Portrait Blur (နောက်ခံဝါး) နှင့် Green/Blue Screen Chroma Key နောက်ခံဖျက်စနစ်များကို တိုက်ရိုက်ချိန်ညှိနိုင်ပါသည်။';
    }
    if (/(phone 2|dual|ဖုန်း ၂|နှစ်လုံး|pair|screen|စခရင်|game|ဂိမ်း)/i.test(q)) {
      return isEn
        ? 'For Dual-Phone Streaming: 1. Open Sources in Phone 1 Studio and copy the 6-digit Pair Link. 2. Open that link on Phone 2 (using TIVO-STUDIO.apk for outer game screen capture). 3. Phone 2 streams the game screen + internal audio while Phone 1 shows your face camera.'
        : 'ဖုန်း ၂ လုံး ချိတ်လွှင့်ရန်:\n1. ဖုန်း ၁ ၏ Sources စခရင်မှ Pair Link ကို Copy ကူးပါ။\n2. ဖုန်း ၂ တွင် TIVO-STUDIO.apk ဖြင့် ထို Link ကိုဖွင့်ပြီး ဂိမ်းစခရင်နှင့် အတွင်းအသံ ပို့လွှတ်ပါ။\n3. ဖုန်း ၁ မှ မျက်နှာကင်မရာဖြင့် ပေါင်းပြီး HD Live တန်းလွှင့်နိုင်ပါသည်။';
    }
    if (/(blue mark|creator mark|verify|ဘလူးမတ်)/i.test(q)) {
      return isEn
        ? 'To apply for the Official Studio Creator Mark (18+), open Profile -> Studio Creator Mark, enter your legal name, date of birth, ID number, and upload 1 clear ID photo.'
        : 'Official Studio Creator Mark (အသက် ၁၈+) လျှောက်ထားရန် ပရိုဖိုင် -> Official Blue Mark တွင် အမည်အရင်း၊ မွေးသက္ကရာဇ်၊ မှတ်ပုံတင်နံပါတ်နှင့် အထောက်အထားဓာတ်ပုံ ၁ ပုံ တင်၍ လျှောက်ထားနိုင်ပါသည်။';
    }
    return isEn
      ? `Hello ${ctx.userName || 'Creator'}. I am TIVO AI for TIVO STUDIO. Ask me about 1080p Dual-Phone Live setup, Chroma Key background removal, Audio Mixer, Esports casting titles, or paste any website link or image for analysis.`
      : `မင်္ဂလာပါ ${ctx.userName || 'Creator'}။ ကျွန်တော် TIVO STUDIO အတွက် TIVO AI ပါ။ ဖုန်း ၂ လုံး ချိတ်လွှင့်နည်း၊ ကင်မရာနောက်ခံဖျက်/Blur၊ Audio Mixer၊ Live ခေါင်းစဉ်ရေးနည်း၊ ပုံစစ်ဆေးခြင်း သို့မဟုတ် Website Link များအကြောင်း မေးမြန်းနိုင်ပါသည်။`;
  }

  if (page === 'admin') {
    return isEn
      ? `Hello Admin. TIVO AI Command Assistant is ready.\n${ctx.customKnowledge ? ctx.customKnowledge.slice(0, 350) : 'Ask me to summarize dashboard metrics, draft official announcements, check receipts/images, or read external websites.'}`
      : `မင်္ဂလာပါ Admin။ TIVO AI Command Assistant အသင့်ဖြစ်နေပါပြီ။\n${ctx.customKnowledge ? ctx.customKnowledge.slice(0, 350) : 'Dashboard အခြေအနေ၊ ကြေညာစာရေးသားခြင်း၊ ပြေစာပုံစစ်ဆေးခြင်းနှင့် Website Link ဖတ်ရှုခြင်းများကို ချက်ချင်းကူညီပေးနိုင်ပါသည်။'}`;
  }

  if (/(who are you|what ai|ဘယ်သူလဲ|ဘာ ai|ဘယ် ai)/i.test(q)) {
    return isEn
      ? 'I am TIVO AI, the official assistant of TIVO. I can check your orders and balance, calculate prices in MMK/THB/USD, guide tournaments and Live Studio setup, read images and external websites, and answer general questions naturally in your language.'
      : 'ကျွန်တော် TIVO AI ပါ — TIVO ၏ တရားဝင် AI အကူအညီဖြစ်ပါတယ်။ အော်ဒါနှင့် လက်ကျန်ငွေစစ်ခြင်း၊ ဈေးနှုန်းတွက်ခြင်း၊ ပြိုင်ပွဲနှင့် Live Studio လမ်းညွှန်ခြင်း၊ ပုံနှင့် Website Link များဖတ်ရှုရှင်းပြခြင်းအပြင် အထွေထွေမေးခွန်းအားလုံးကို ကူညီဖြေကြားပေးနိုင်ပါတယ်။';
  }

  if (hasImage) {
    return isEn
      ? 'Image received. Let me know what you want me to check or explain from this image.'
      : 'ပုံကို လက်ခံရရှိပါပြီ။ ဤပုံထဲမှ မည်သည့်အချက်ကို စစ်ဆေးရှင်းပြပေးရမလဲ ပြောပြပေးပါ။';
  }

  if (/(order|အော်ဒါ|မှာထား|status|လက်ကျန်|balance|deposit|ငွေသွင်း)/i.test(q)) {
    const orders = (ctx.userOrders || []).slice(0, 5);
    const deps = (ctx.userDeposits || []).slice(0, 3);
    const parts = [`သင့် TIVO Card လက်ကျန်ငွေ: ${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK`];
    if (orders.length) parts.push('နောက်ဆုံး အော်ဒါမှတ်တမ်းများ:\n' + orders.map((o) => `• ${o.id} — ${o.gameName} (${o.packageTitle}) • ${o.status}`).join('\n'));
    else parts.push('လက်ရှိ အော်ဒါမှတ်တမ်း မရှိသေးပါ။');
    if (deps.length) parts.push('နောက်ဆုံး ငွေဖြည့်မှတ်တမ်းများ:\n' + deps.map((d) => `• ${d.id} — ${Number(d.amountMmk || 0).toLocaleString()} MMK • ${d.status}`).join('\n'));
    return parts.join('\n\n');
  }

  if (/(facebook|fb|tiktok|telegram|tg|messenger|youtube|viber|link|contact|ဆက်သွယ်|လင့်|လင့်)/i.test(q)) {
    const trnLinks = (ctx.tournaments || []).filter((t) => t.publicLink).map((t) => `• ${t.title}: ${t.publicLink}`);
    const parts = [];
    if (socBlock) parts.push(socBlock);
    if (trnLinks.length) parts.push(`ပြိုင်ပွဲလင့်ခ်များ:\n${trnLinks.join('\n')}`);
    return parts.length ? parts.join('\n\n') : 'တရားဝင် ဆက်သွယ်ရန်လင့်ခ်များကို မကြာမီ ထည့်သွင်းပေးပါမည်။';
  }

  if (/(chatgpt|gemini|claude|midjourney|capcut|canva|spotify|youtube|netflix|tiktok coin|discount|price|လျှော့|ဈေး|စျေး|စိန်|uc|ဝယ်)/i.test(q)) {
    const deals = (ctx.discountedPackages || []).slice(0, 6);
    const lines = [];
    if (deals.length) {
      lines.push('လျှော့ဈေး Package များ:');
      deals.forEach((d) => lines.push(`• ${d.game} — ${d.title}: ${d.finalPriceMmk.toLocaleString()} MMK (-${d.discountPct}%)`));
    }
    if ((ctx.gamesCatalog || []).length) {
      lines.push('စတိုးတွင် ရရှိနိုင်သော ဝန်ဆောင်မှုများ:');
      ctx.gamesCatalog.slice(0, 10).forEach((g) => {
        const s = (g.samplePacks || []).slice(0, 2).map((p) => `${p.title} (${p.finalPriceMmk.toLocaleString()} MMK)`).join(', ');
        lines.push(`• ${g.name}${s ? `: ${s}` : ''}`);
      });
    }
    return lines.join('\n');
  }

  if (/(ပြိုင်ပွဲ|tournament|ဖောင်|register|စည်းကမ်း)/i.test(q)) {
    const trns = (ctx.tournaments || []).slice(0, 5);
    const txt = trns.length ? trns.map((t) => `• ${t.title} (${t.game} • ${t.format} • ဆုကြေး: ${t.prizePool || 'TBA'})`).join('\n') : 'လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။';
    return `လက်ရှိ ပြိုင်ပွဲများ:\n${txt}`;
  }

  if (/(wallet|ငွေဖြည့်|bank|ဘဏ်|rate|ငွေလဲ|kbz|wave|aya|krungthai|visa)/i.test(q)) {
    const r = ctx.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
    const bList = (ctx.banks || []).map((b) => `• ${b.name} (${b.currency}): ${b.accountNumber || '-'} (${b.accountName || 'TIVO'})`).join('\n');
    return `TIVO Card လက်ကျန်: ${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK\nငွေလဲနှုန်း: 1 THB = ${r.thbToMmk} MMK • 1 USD = ${r.usdToMmk} MMK\n\nငွေလွှဲဘဏ်များ:\n${bList}`;
  }

  return isEn
    ? `Hi ${ctx.userName || 'there'}, I am TIVO AI. How can I help you today?`
    : `မင်္ဂလာပါ ${ctx.userName || 'Member'} — ကျွန်တော် TIVO AI ပါ။ ဘာများကူညီပေးရမလဲ ပြောပြပေးပါ။`;
}

async function generateContextualAiReply({ userText, imageBase64 = '', history = [], page = 'store', userName = 'Member', lang = 'my', voiceMode = false, ctx = {} }, env) {
  const LANG_NAMES = {
    my: 'Burmese (Myanmar)', en: 'English', th: 'Thai', zh: 'Chinese', ja: 'Japanese',
    ko: 'Korean', vi: 'Vietnamese', id: 'Indonesian', ms: 'Malay', hi: 'Hindi', es: 'Spanish', fr: 'French',
  };
  const langLabel = LANG_NAMES[String(lang || 'my').toLowerCase()] || 'English';
  const extWebSummary = await fetchExternalWebContext(userText);

  const dealsStr = (ctx.discountedPackages || []).slice(0, 12).map((d) => `${d.game} ${d.title}: ${d.finalPriceMmk} MMK (-${d.discountPct}%)`).join('; ') || 'Standard official rates';
  const gamesDetailStr = (ctx.gamesCatalog || []).slice(0, 22).map((g) => `${g.name} [${(g.samplePacks || []).slice(0, 3).map((p) => `${p.title}=${p.finalPriceMmk}MMK`).join(', ')}]`).join(' | ');
  const banksStr = (ctx.banks || []).map((b) => `${b.name}(${b.currency}): ${b.accountNumber} (${b.accountName})`).join(' | ') || 'KBZPay, WavePay, AYA Pay, CB Pay, uabpay, Krungthai, TrueMoney, Visa';
  const socialStr = Object.entries(ctx.socialLinks || {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' | ') || 'None';
  const trnStr = (ctx.tournaments || []).slice(0, 6).map((t) => `${t.title} (${t.game}, ${t.format}, Prize:${t.prizePool}, Entry:${t.entryFeeMmk}MMK)`).join(' | ') || 'None';
  const wgrStr = (ctx.openWagers || []).slice(0, 6).map((w) => `${w.gameName} ${w.mode} ${w.stakeMmk}MMK "${w.title}"`).join(' | ') || 'None';
  const ordersStr = ctx.orderLookupEnabled !== false ? ((ctx.userOrders || []).slice(0, 6).map((o) => `${o.id}: ${o.gameName} ${o.packageTitle} [${o.status}]`).join('; ') || 'None') : 'Disabled';
  const depsStr = ctx.orderLookupEnabled !== false ? ((ctx.userDeposits || []).slice(0, 4).map((d) => `${d.id}: ${d.amountMmk}MMK [${d.status}]`).join('; ') || 'None') : 'Disabled';
  const regsStr = ctx.orderLookupEnabled !== false ? ((ctx.userRegistrations || []).slice(0, 4).map((r) => `${r.squadName} (${r.tournamentTitle}) [${r.status}]`).join('; ') || 'None') : 'Disabled';
  const customNote = String(ctx.customKnowledge || '').trim();

  const roleContext = page === 'studio'
    ? `You are TIVO AI inside TIVO STUDIO (the official Live Broadcast & Esports Creator platform). Help creators with 1080p Dual-Phone Live streaming, outer game screen capture (TIVO-STUDIO.apk), Green/Blue Screen Chroma Key background removal, Studio Portrait Blur, Audio Mixer, OBS-style Scenes, Match Scoreboards, Creator Mark, stream titles, gaming strategy, image analysis, external websites, and general knowledge.`
    : page === 'admin'
      ? `You are TIVO AI Command Assistant inside the TIVO Admin Panel. Help the administrator analyze platform stats, manage User Accounts (TV-ID) and Live Studio Accounts (ST-ID), draft official notices, inspect screenshots/receipts, read external websites, and solve operational or technical tasks.`
      : `You are TIVO AI, the official intelligent assistant of TIVO SHOP. Help users with game top-ups, AI/Pro App subscriptions, order/wallet checks, tournaments, wagers, Live watching, TIVO STUDIO onboarding, image/receipt reading, external websites, and ANY general knowledge question.`;

  const sysPrompt = `${roleContext}

CRITICAL STYLE & CAPABILITY RULES:
1. Sole identity is TIVO AI. Never mention Groq, OpenAI, Llama, Anthropic, Gemini API, or backend keys.
2. STRICT FORMATTING: NEVER use asterisks (* or **), underscores (__), backticks, or markdown hashes (#) anywhere in your response. Write clean, natural plain text using numbered steps (1., 2., 3.) or simple bullet dots (•) only when helpful.
3. HUMAN-LIKE QUALITY: Reply naturally like an insightful, warm, fluent human expert in ${langLabel} (or automatically match the exact language the user writes in across any world language). Be direct and deeply understand what the user really needs — zero robotic filler or unnecessary padding.${voiceMode ? ' The user is in LIVE VOICE MODE: speak in 2 to 4 smooth, natural spoken sentences with zero URLs or symbols.' : ''}
4. FULL UNDERSTANDING: Answer BOTH TIVO platform questions AND external general knowledge, technology, gaming builds, coding, images, and external websites (if webpage content is provided below, summarize or answer accurately from it).
${page !== 'admin' ? '5. Never say "Admin" to users; say "TIVO Official" or "TIVO Support".' : ''}

LIVE PLATFORM CONTEXT:
- User/Actor: ${userName} | Screen: ${page} | Balance: ${Number(ctx.walletBalanceMmk || 0).toLocaleString()} MMK
- Orders: ${ordersStr} | Deposits: ${depsStr} | Tournament Regs: ${regsStr}
- Catalog: ${gamesDetailStr || ctx.gamesText || 'Games, AI Plans, Pro Apps, Gift Cards'}
- Discounts: ${dealsStr}
- Exchange Rates: 1 THB = ${ctx.exchangeRates?.thbToMmk || 130} MMK | 1 USD = ${ctx.exchangeRates?.usdToMmk || 4500} MMK
- Banks: ${banksStr} | Socials: ${socialStr}
- Tournaments: ${trnStr} | Open Wagers: ${wgrStr}
- Active Lives: ${ctx.activeLives ?? (Boolean(ctx.liveStatus?.regLive) || Boolean(ctx.liveStatus?.trnLive))}
${customNote ? `\nCUSTOM KNOWLEDGE:\n${customNote}` : ''}${ctx.adaptiveMemory ? `\nADAPTIVE LEARNED EXPERIENCE (Tier ${ctx.maturityLevel || 1}):\n${ctx.adaptiveMemory}` : ''}
${extWebSummary ? `\n${extWebSummary}` : ''}`;

  const hasImage = Boolean(imageBase64 && String(imageBase64).startsWith('data:image/'));
  const msgs = [{ role: 'system', content: sysPrompt }];
  (history || []).slice(-8).forEach((m) => {
    const txt = String(m.content || m.text || '').trim().slice(0, 600);
    if (txt) msgs.push({ role: m.role === 'user' || m.sender === 'user' ? 'user' : 'assistant', content: txt });
  });

  if (hasImage) {
    msgs.push({
      role: 'user',
      content: [
        { type: 'text', text: String(userText || 'Please inspect this image and explain the important details clearly.').slice(0, 800) },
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
        const reply = await callEngine(msgs, env, 1150, vm);
        if (reply) return { ok: true, provider: 'tivo-vision', text: cleanAiOutputText(sanitizeTivoIdentity(reply)) };
      } catch (_) {}
    }
  } else {
    msgs.push({ role: 'user', content: String(userText || '').slice(0, 1200) });
    try {
      const reply = await callEngine(msgs, env, voiceMode ? 420 : 1200);
      if (reply) return { ok: true, provider: 'tivo-core', modelUsed: _cachedWorkingModel || env.groqModel || 'tivo-adaptive-core', text: cleanAiOutputText(sanitizeTivoIdentity(reply)) };
    } catch (_) {}
  }

  return {
    ok: true,
    provider: 'tivo-local',
    text: cleanAiOutputText(buildSmartLocalReply({ userText, page, lang, ctx: { ...ctx, userName }, hasImage })),
  };
}

async function generateAdminDraft({ task, gameKey = 'mlbb', context = '' }, env) {
  const sys = `You are TIVO Operations Assistant. Write crisp, ready-to-use Burmese (Myanmar) text with no code fences.`;
  let prompt = '';
  if (task === 'tournament_rules') {
    prompt = `Write 5 concise, numbered official esports tournament rules in Burmese for ${gameKey.toUpperCase()}. Context: ${context || 'Fair Play, Anti-Cheat, Schedule, Walkover, Result Screenshot'}.`;
  } else if (task === 'notification') {
    prompt = `Write a short 2-sentence promotional Burmese notification for TIVO about: ${context || 'Special Discount and New Tournament'}.`;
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
      text: `၁။ ${gameKey.toUpperCase()} Official Custom Tournament Mode ဖြင့်သာ ယှဉ်ပြိုင်ရမည်။\n၂။ Cheat, Script, Map Hack နှင့် Bug Abuse များ လုံးဝတားမြစ်သည်။\n၃။ ပွဲမစမီ ၁၅ မိနစ်အလို Lobby ထဲ ဝင်ရောက်ရမည်။\n၄။ ဝင်ကြေးအတည်ပြုပြီးသော အသင်းများထံ Room ID/Pass ပေးပို့မည်။\n၅။ ပွဲအပြီး Result Screenshot တင်ပြရမည်ဖြစ်ပြီး ဒိုင်၏ ဆုံးဖြတ်ချက်သာ အတည်ဖြစ်သည်။`,
    };
  }
  if (task === 'notification') {
    return { ok: true, provider: 'tivo-local', text: `TIVO တွင် ${context || 'အထူးလျှော့ဈေးနှင့် ပြိုင်ပွဲအသစ်'} ဖွင့်လှစ်ထားပါပြီ။ အခုပဲ ဝင်ရောက်ကြည့်ရှုလိုက်ပါ။` };
  }
  return { ok: true, provider: 'tivo-local', text: `မင်္ဂလာပါ — TIVO Support မှ စစ်ဆေးဆောင်ရွက်ပေးနေပါသည်။ Order ID သို့မဟုတ် အကောင့်အချက်အလက် ပေးပို့ထားပေးပါ။` };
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
      customKnowledge: dbSummary?.customKnowledge || '',
    },
  }, env);
  return { ok: res.provider === 'tivo-core' || res.provider === 'tivo-vision', text: res.text };
}

async function testGroqConnection(env) {
  try {
    const reply = await callEngine([{ role: 'user', content: 'Reply OK' }], env, 30);
    return { ok: true, reply, model: _cachedWorkingModel || 'TIVO AI Engine' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

module.exports = { generateSupportReply, generateContextualAiReply, generateAdminDraft, testGroqConnection };
