const CRITICAL_KEYWORDS = [
  'မရောက်', 'မဝင်', 'ငွေလွှဲပြီး', 'ပျောက်', 'လိမ်', 'မှား', 'ပြန်အမ်း', 'တာဝန်ခံ', 'ဝန်ထမ်း',
  'လူနဲ့ပြော', 'admin', 'အန်မင်', 'အက်ဒမင်', 'ဆက်သွယ်ပေး', 'ဝန်ထမ်းနဲ့', 'refund', 'missing', 'not received', 'wrong id', 'scam', 'fake slip', 'ban', 'unban',
  'appeal', 'dispute', 'human', 'agent', 'ไม่ได้รับ', 'คืนเงิน', 'โอนแล้ว',
];

function detectEscalationIntent(text) {
  const lower = String(text || '').toLowerCase();
  return CRITICAL_KEYWORDS.some((kw) => lower.includes(kw));
}

function cleanApiKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '').trim();
}

function buildShopKnowledgePrompt(db, userOrders = []) {
  const rates = db.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };
  const gamesSummary = (db.games || [])
    .map((g) => {
      const packs = (g.packages || [])
        .map((p) => {
          const disc = Number(p.discountPct || 0);
          const finalPrice = disc > 0 ? Math.round(p.priceMmk * (1 - disc / 100)) : p.priceMmk;
          return `${p.title}: ${finalPrice.toLocaleString()} MMK${disc > 0 ? ` (-${disc}%)` : ''}`;
        })
        .join(', ');
      return `- ${g.name} (${g.shortName}): ${packs}`;
    })
    .join('\n');

  const banksSummary = (db.banks || [])
    .map((b) => `- ${b.name} [${b.currency || 'MMK'}]: ${b.accountNumber} (${b.accountName})`)
    .join('\n');

  const activeTournaments = (db.tournaments || [])
    .filter((t) => t.active)
    .map(
      (t) =>
        `- ${t.title} (${t.game}, ${t.format}) | Prize: ${t.prizePool} | Entry Fee: ${Number(t.entryFeeMmk || 0).toLocaleString()} MMK | Schedule: ${t.scheduleText}`
    )
    .join('\n');

  const ordersSummary = userOrders.length
    ? userOrders
        .slice(0, 5)
        .map((o) => `- ${o.id}: ${o.gameName} ${o.packageTitle} (ID: ${o.gameId}) -> Status: ${o.status} (${o.statusNote})`)
        .join('\n')
    : 'No recent orders for this user.';

  return `You are TIVO AI Assistant for "TIVO Gaming Shop" (Official 24/7 Game Top-Up Store, Persistent Wallet & Esports Platform).
Answer warmly, naturally, accurately, and concisely in the SAME language the user writes in (Burmese / English / Thai).
STRICT RULE: NEVER say "Admin" or "အက်ဒမင်". Always refer to human staff as "TIVO ဝန်ဆောင်မှုအဖွဲ့" (Burmese) or "TIVO Support Team" (English).

LIVE STORE DATA:
Games & Current Prices:
${gamesSummary}

Supported Currencies & Official Payment Accounts:
- Exchange Rates: 1 THB = ${rates.thbToMmk} MMK | 1 USD = ${rates.usdToMmk} MMK
- MMK: KBZPay, WavePay, AYA Pay, CB Pay
- THB (Thai Baht): Krungthai Bank ONLY
- USD: Visa Card
${banksSummary}

TIVO Wallet System:
- Users can deposit 10,000 MMK to 1,000,000 MMK (or THB via Krungthai Bank / USD via Visa Card) into their TIVO Wallet.
- Remaining balance stays permanently safe and can be used for future Diamond/UC purchases anytime.

Active Tournaments:
${activeTournaments || 'Currently no open tournament announced.'}

Current User's Recent Orders:
${ordersSummary}

ESCALATION RULE:
Only if the user has a real payment dispute, missing diamonds/UC, wrong Game ID, refund request, or asks to speak to a human staff member, append [[ESCALATE_STAFF]] at the very end of your reply and assure them that TIVO Support Team has been notified.`;
}

async function fetchGroqWithTimeout(url, options, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGroqModel(apiKey, model, chatMessages) {
  const res = await fetchGroqWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      temperature: 0.4,
      max_tokens: 600,
    }),
  });
  const txt = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(`Groq ${model} HTTP ${res.status}: ${txt.slice(0, 220)}`);
  }
  const data = JSON.parse(txt);
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

async function discoverActiveGroqModel(apiKey) {
  try {
    const res = await fetchGroqWithTimeout('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    }, 8000);
    if (!res.ok) return null;
    const j = await res.json();
    const ids = (j?.data || []).map((m) => m.id).filter(Boolean);
    const preferred = ids.find((id) => /llama-3\.3|llama-3\.1|llama3|qwen|gemma|mixtral|gpt-oss/i.test(id) && !/whisper|guard|vision|tts|playai/i.test(id));
    return preferred || ids.find((id) => !/whisper|guard|tts|playai/i.test(id)) || null;
  } catch (_) {
    return null;
  }
}

async function testGroqConnection(runtimeSettings = {}) {
  const apiKey = cleanApiKey(runtimeSettings.groqApiKey || process.env.GROQ_API_KEY || '');
  if (!apiKey) return { ok: false, error: 'GROQ_API_KEY is empty in Render Environment Variables.' };
  const primaryModel = String(runtimeSettings.groqModel || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
  const candidates = [primaryModel, 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'].filter((v, i, a) => v && a.indexOf(v) === i);
  let lastErr = '';
  for (const mdl of candidates) {
    try {
      const reply = await callGroqModel(apiKey, mdl, [{ role: 'user', content: 'Say OK' }]);
      if (reply) return { ok: true, model: mdl, sample: reply.slice(0, 40) };
    } catch (e) {
      lastErr = e.message;
    }
  }
  const discovered = await discoverActiveGroqModel(apiKey);
  if (discovered) {
    try {
      const reply = await callGroqModel(apiKey, discovered, [{ role: 'user', content: 'Say OK' }]);
      if (reply) return { ok: true, model: discovered, sample: reply.slice(0, 40) };
    } catch (e) {
      lastErr = e.message;
    }
  }
  return { ok: false, error: lastErr || 'Groq API request failed' };
}

async function generateSupportReply({ message, history = [], lang = 'my', db, userOrders = [], runtimeSettings = {} }) {
  const apiKey = cleanApiKey(runtimeSettings.groqApiKey || process.env.GROQ_API_KEY || '');
  const primaryModel = String(runtimeSettings.groqModel || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
  const keywordEscalate = detectEscalationIntent(message);
  let lastError = '';

  if (apiKey) {
    const systemPrompt = buildShopKnowledgePrompt(db, userOrders);
    // Avoid duplicating the latest user message if already present at end of history
    const prior = (history || [])
      .slice(-12)
      .filter((m) => m && m.text && String(m.text).trim().length > 0);
    const trimmedHistory = prior.length && prior[prior.length - 1].sender === 'user' && prior[prior.length - 1].text === message
      ? prior.slice(0, -1)
      : prior;

    const chatMessages = [
      { role: 'system', content: systemPrompt },
      ...trimmedHistory.slice(-10).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: String(m.text),
      })),
      { role: 'user', content: String(message || '') },
    ];

    const modelsToTry = [primaryModel, 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'llama-3.1-70b-versatile']
      .filter((v, i, a) => v && a.indexOf(v) === i);

    for (const mdl of modelsToTry) {
      try {
        let reply = await callGroqModel(apiKey, mdl, chatMessages);
        if (reply) {
          const aiEscalate = reply.includes('[[ESCALATE_STAFF]]');
          reply = reply.replace(/\[\[ESCALATE_STAFF\]\]/g, '').trim();
          return { reply, escalated: aiEscalate || keywordEscalate, engine: `Groq AI (${mdl})`, error: null };
        }
      } catch (err) {
        lastError = err.message;
        console.error('[Groq AI Error]', err.message);
      }
    }

    // Last resort: auto-discover an active model on this Groq account
    const discovered = await discoverActiveGroqModel(apiKey);
    if (discovered && !modelsToTry.includes(discovered)) {
      try {
        let reply = await callGroqModel(apiKey, discovered, chatMessages);
        if (reply) {
          const aiEscalate = reply.includes('[[ESCALATE_STAFF]]');
          reply = reply.replace(/\[\[ESCALATE_STAFF\]\]/g, '').trim();
          return { reply, escalated: aiEscalate || keywordEscalate, engine: `Groq AI (${discovered})`, error: null };
        }
      } catch (err) {
        lastError = err.message;
        console.error('[Groq AI Discovery Error]', err.message);
      }
    }
  } else {
    lastError = 'GROQ_API_KEY not configured';
  }

  const lower = String(message || '').toLowerCase();
  const isEn = lang === 'en' && !/[က-႟]/.test(message);

  if (keywordEscalate) {
    return {
      reply: isEn
        ? 'I have notified the TIVO Support Team directly. Please share your Order ID or Payment Slip details here and our team will reply shortly.'
        : 'ဒီကိစ္စကို TIVO ဝန်ဆောင်မှုအဖွဲ့ထံ တိုက်ရိုက်အကြောင်းကြားပေးလိုက်ပါပြီ။ သင့် Order ID နဲ့ ငွေလွှဲပြေစာအချက်အလက်ကို ဒီမှာပဲ ပို့ထားပေးပါ — ဝန်ဆောင်မှုအဖွဲ့မှ မကြာမီ တိုက်ရိုက်ပြန်ဖြေပေးပါမည်။',
      escalated: true,
      engine: 'TIVO Assistant (Fallback)',
      error: lastError,
    };
  }

  if (/wallet|ငွေဖြည့်|လက်ကျန်|ဘဏ်|krungthai|visa|ဘတ်|thb/i.test(lower)) {
    return {
      reply: isEn
        ? 'You can top up your TIVO Wallet or pay directly using MMK (KBZPay, WavePay, AYA Pay, CB Pay), Thai Baht via Krungthai Bank, or USD via Visa Card.'
        : 'TIVO Wallet ငွေဖြည့်ခြင်းနှင့် တိုက်ရိုက်ဝယ်ယူခြင်းတို့ကို မြန်မာကျပ် (KBZPay, WavePay, AYA Pay, CB Pay)၊ ထိုင်းဘတ် (Krungthai Bank) နှင့် Visa Card (USD) တို့ဖြင့် ပေးချေနိုင်ပါတယ်။',
      escalated: false,
      engine: 'TIVO Assistant (Fallback)',
      error: lastError,
    };
  }

  return {
    reply: isEn
      ? 'Welcome to TIVO Gaming Shop Support! Ask me about MLBB/PUBG/Free Fire prices, TIVO Wallet, Krungthai Bank THB, Visa payments, or tournaments.'
      : 'TIVO Gaming Shop အကူအညီစင်တာမှ ကြိုဆိုပါတယ်။ MLBB / PUBG / Free Fire စိန်နှင့် UC ဈေးနှုန်းများ၊ Wallet ငွေဖြည့်နည်း၊ ထိုင်းဘတ် (Krungthai Bank)၊ Visa Card နှင့် ပြိုင်ပွဲများအကြောင်း မေးမြန်းနိုင်ပါတယ်။',
    escalated: false,
    engine: 'TIVO Assistant (Fallback)',
    error: lastError,
  };
}

module.exports = { generateSupportReply, detectEscalationIntent, testGroqConnection };
