const CRITICAL_KEYWORDS = [
  'မရောက်', 'မဝင်', 'ငွေလွှဲပြီး', 'ပျောက်', 'လိမ်', 'မှား', 'ပြန်အမ်း', 'တာဝန်ခံ', 'ဝန်ထမ်း',
  'လူနဲ့ပြော', 'refund', 'missing', 'not received', 'wrong id', 'scam', 'fake slip', 'ban', 'unban',
  'appeal', 'dispute', 'human', 'agent', 'support', 'ไม่ได้รับ', 'คืนเงิน', 'โอนแล้ว',
];

function detectEscalationIntent(text) {
  const lower = String(text || '').toLowerCase();
  return CRITICAL_KEYWORDS.some((kw) => lower.includes(kw));
}

function buildShopKnowledgePrompt(db, userOrders = []) {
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
    .map((b) => `- ${b.name}: ${b.accountNumber} (${b.accountName})`)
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

  return `You are TIV4 AI Assistant for "TIV4 Gaming Shop" (Official 24/7 Game Top-Up Store, Persistent Wallet & Esports Platform).
Answer warmly, accurately, and concisely in the SAME language the user writes in (Burmese / English / Thai).
IMPORTANT: NEVER use the word "Admin" or "အက်ဒမင်". Always refer to the human team as "TIV4 ဝန်ဆောင်မှုအဖွဲ့" (in Burmese) or "TIV4 Support Team" (in English).

LIVE STORE DATA:
Games & Current Prices:
${gamesSummary}

Official Payment Banks:
${banksSummary}

TIV4 Wallet System:
- Users can deposit 10,000 MMK to 1,000,000 MMK into their TIV4 Wallet via KBZPay, WavePay, AYA Pay, or CB Pay.
- Remaining balance stays permanently safe and can be used for future Diamond/UC purchases anytime.

Active Tournaments:
${activeTournaments || 'Currently no open tournament announced.'}

Current User's Recent Orders:
${ordersSummary}

ESCALATION RULE:
If the user has a payment dispute, missing diamonds/UC, wrong Game ID, refund request, or asks to speak with a human staff member, append [[ESCALATE_STAFF]] at the very end of your reply and assure them that TIV4 Support Team has been notified and will reply right here shortly.`;
}

async function callGroqModel(apiKey, model, chatMessages) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      temperature: 0.35,
      max_tokens: 550,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq ${model} HTTP ${res.status}: ${errText.slice(0, 160)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

async function generateSupportReply({ message, history = [], lang = 'my', db, userOrders = [], runtimeSettings = {} }) {
  const apiKey = String(runtimeSettings.groqApiKey || process.env.GROQ_API_KEY || '').trim();
  const primaryModel = String(runtimeSettings.groqModel || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
  const keywordEscalate = detectEscalationIntent(message);

  if (apiKey) {
    const systemPrompt = buildShopKnowledgePrompt(db, userOrders);
    const chatMessages = [
      { role: 'system', content: systemPrompt },
      ...history
        .slice(-10)
        .filter((m) => m && m.text)
        .map((m) => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: String(m.text),
        })),
      { role: 'user', content: String(message || '') },
    ];

    const modelsToTry = [primaryModel, 'llama-3.1-8b-instant'].filter((v, i, a) => v && a.indexOf(v) === i);
    for (const mdl of modelsToTry) {
      try {
        let reply = await callGroqModel(apiKey, mdl, chatMessages);
        if (reply) {
          const aiEscalate = reply.includes('[[ESCALATE_STAFF]]');
          reply = reply.replace(/\[\[ESCALATE_STAFF\]\]/g, '').trim();
          return { reply, escalated: aiEscalate || keywordEscalate, engine: `Groq AI (${mdl})` };
        }
      } catch (err) {
        console.error('[Groq AI Error]', err.message);
      }
    }
  }

  const lower = String(message || '').toLowerCase();
  const isEn = lang === 'en' && !/[က-႟]/.test(message);

  if (keywordEscalate) {
    return {
      reply: isEn
        ? 'I have notified the TIV4 Support Team directly. Please share your Order ID or Payment Slip details here and our team will reply shortly.'
        : 'ဒီကိစ္စကို TIV4 ဝန်ဆောင်မှုအဖွဲ့ထံ တိုက်ရိုက်အကြောင်းကြားပေးလိုက်ပါပြီ။ သင့် Order ID နဲ့ ငွေလွှဲပြေစာအချက်အလက်ကို ဒီမှာပဲ ပို့ထားပေးပါ — ဝန်ဆောင်မှုအဖွဲ့မှ မကြာမီ တိုက်ရိုက်ပြန်ဖြေပေးပါမည်။',
      escalated: true,
      engine: 'TIV4 Assistant',
    };
  }

  if (/wallet|ငွေဖြည့်|လက်ကျန်|ဘဏ်/i.test(lower)) {
    return {
      reply: isEn
        ? 'You can top up your TIV4 Wallet from 10,000 MMK to 1,000,000 MMK using KBZPay, WavePay, AYA Pay, or CB Pay. Your remaining balance never expires and can be used anytime.'
        : 'TIV4 Wallet ထဲသို့ 10,000 MMK မှ 1,000,000 MMK (၁၀ သိန်း) အထိ KBZPay, WavePay, AYA Pay, CB Pay တို့ဖြင့် ငွေဖြည့်ထားနိုင်ပါတယ်။ ဝယ်ယူပြီး ကျန်ငွေများကို နောက်မှ မပျောက်မပျက် ဆက်လက်အသုံးပြုနိုင်ပါတယ်။',
      escalated: false,
      engine: 'TIV4 Assistant',
    };
  }

  return {
    reply: isEn
      ? 'Welcome to TIV4 Gaming Shop Support! Ask me about Diamond/UC prices, TIV4 Wallet top-ups, tournaments, or live matches.'
      : 'TIV4 Gaming Shop အကူအညီစင်တာမှ ကြိုဆိုပါတယ်။ Diamond/UC ဈေးနှုန်း၊ TIV4 Wallet ငွေဖြည့်နည်း၊ ပြိုင်ပွဲနှင့် တခြားသိလိုသည်များကို မေးမြန်းနိုင်ပါတယ်။',
    escalated: false,
    engine: 'TIV4 Assistant',
  };
}

module.exports = { generateSupportReply, detectEscalationIntent };
