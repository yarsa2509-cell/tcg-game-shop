/**
 * Groq AI Support Engine (llama-3.3-70b-versatile)
 * Knows live TIV4 Gaming Shop pricing, discounts, banks, tournaments, rules & user's orders.
 * Automatically escalates major/unresolved issues to Admin with priority alerts.
 */
const CRITICAL_KEYWORDS = [
  'မရောက်', 'မဝင်', 'ငွေလွှဲပြီး', 'ပျောက်', 'လိမ်', 'မှား', 'ပြန်အမ်း', 'admin', 'အက်ဒမင်',
  'လူနဲ့ပြော', 'refund', 'missing', 'not received', 'wrong id', 'scam', 'fake slip', 'ban', 'unban',
  'appeal', 'dispute', 'human', 'agent', 'ไม่ได้รับ', 'คืนเงิน', 'แอดมิน', 'โอนแล้ว',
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

  return `You are TIV4 AI Support Assistant for "TIV4 Gaming Shop" (Official 24/7 Game Top-Up Store & Esports Live Platform).
Answer warmly, accurately, and concisely in the SAME language the user writes in (Burmese / English / Thai).

LIVE STORE DATA:
Games & Current Prices:
${gamesSummary}

Official Payment Banks:
${banksSummary}

Active Tournaments (Users can only register when an active tournament is posted):
${activeTournaments || 'Currently no open tournament announced by Admin.'}

Official Tournament Rules:
1. Squad Logo, Squad Name, Leader Telegram @username, Phone, and Player Photos are officially published on TCG broadcasts.
2. 10-MINUTE LATE RULE: If a team is more than 10 minutes late past match start time, it is an automatic LOSE and the opposing team wins.
3. No cheats, scripts, maphack, or abusive language. Admin referee decision is final.

Top-Up Verification Policy:
- Users select Game -> enter Player ID (+ Server ID for MLBB) -> select Package -> transfer exact MMK to official Bank -> upload Payment Slip Screenshot + Transaction ID.
- Duplicate slips/Txn IDs are automatically blocked. Diamonds/UC are delivered only after real payment verification.

Current User's Recent Orders:
${ordersSummary}

ESCALATION RULE (VERY IMPORTANT):
If the user has a major problem you cannot directly fix (such as: paid money but diamonds/UC not received, wrong Game ID entered after payment, payment slip rejected dispute, refund request, account ban appeal, tournament dispute, or explicitly asks to speak with an Admin), include the exact token [[ESCALATE_ADMIN]] at the very end of your reply, and tell the user clearly that you have notified a live Support Team who will reply right here in this chat shortly.`;
}

async function generateSupportReply({ message, history = [], lang = 'my', db, userOrders = [], runtimeSettings = {} }) {
  const apiKey = runtimeSettings.groqApiKey || process.env.GROQ_API_KEY || '';
  const model = runtimeSettings.groqModel || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  const keywordEscalate = detectEscalationIntent(message);

  if (apiKey) {
    try {
      const systemPrompt = buildShopKnowledgePrompt(db, userOrders);
      const chatMessages = [
        { role: 'system', content: systemPrompt },
        ...history.slice(-10).map((m) => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text,
        })),
        { role: 'user', content: message },
      ];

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

      if (res.ok) {
        const data = await res.json();
        let reply = data?.choices?.[0]?.message?.content?.trim() || '';
        const aiEscalate = reply.includes('[[ESCALATE_ADMIN]]');
        reply = reply.replace(/\[\[ESCALATE_ADMIN\]\]/g, '').trim();
        if (reply) {
          return {
            reply,
            escalated: aiEscalate || keywordEscalate,
            engine: `Groq AI (${model})`,
          };
        }
      }
    } catch (err) {
      console.error('[Groq AI] API fallback:', err.message);
    }
  }

  // Intelligent Built-in Knowledge Fallback (when Groq API key is not configured yet)
  const lower = String(message || '').toLowerCase();
  const isEn = lang === 'en' && !/[က-႟]/.test(message);

  if (keywordEscalate) {
    return {
      reply: isEn
        ? 'I have escalated your priority issue directly to a live Support Team. Please share your Order ID or Payment Slip details here — an Admin has been alerted and will reply shortly.'
        : 'ဒီကိစ္စက အရေးကြီးတဲ့ပြဿနာဖြစ်လို့ Support Team ဆီ တိုက်ရိုက်အချက်ပေး ချိတ်ဆက်ပေးလိုက်ပါပြီ။ သင့် Order ID နဲ့ ငွေလွှဲပြေစာအချက်အလက်ကို ဒီမှာပဲ ထည့်ထားပေးပါ — Admin မှ မကြာမီ တိုက်ရိုက်ပြန်ဖြေပေးပါမည်။',
      escalated: true,
      engine: 'TCG Smart Assistant',
    };
  }

  if (/price|ဈေး|diamond|uc|စိန်|ဝယ်/i.test(lower)) {
    const mlFirst = db.games?.[0]?.packages?.slice(0, 3)
      .map((p) => {
        const d = Number(p.discountPct || 0);
        const fp = d > 0 ? Math.round(p.priceMmk * (1 - d / 100)) : p.priceMmk;
        return `${p.title} (${fp.toLocaleString()} MMK)`;
      })
      .join(', ');
    return {
      reply: isEn
        ? `You can buy MLBB Diamonds, PUBG UC, and Free Fire Diamonds 24/7 on the Store page. Popular packs right now: ${mlFirst}. Simply enter your Player ID, pick a package, transfer to KBZPay/WavePay/AYA/CB Pay, and upload your slip.`
        : `Store စာမျက်နှာမှာ Mobile Legends, PUBG UC နဲ့ Free Fire Diamonds တွေကို ၂၄ နာရီ ဝယ်ယူနိုင်ပါတယ်။ လူကြိုက်များတဲ့ MLBB ဈေးနှုန်းတချို့ကတော့ ${mlFirst} ဖြစ်ပါတယ်။ Game ID ထည့်၊ Package ရွေးပြီး ဘဏ်ငွေလွှဲပြေစာတင်လိုက်ရုံပါပဲ။`,
      escalated: false,
      engine: 'TCG Smart Assistant',
    };
  }

  if (/tournament|ပြိုင်ပွဲ|ဖောင်|စည်းကမ်း|rule|10/i.test(lower)) {
    const active = (db.tournaments || []).filter((t) => t.active);
    return {
      reply: active.length
        ? (isEn
            ? `Open Tournament right now: "${active[0].title}" (${active[0].game}, Prize: ${active[0].prizePool}). Go to the Tournaments tab to submit your Squad Logo, Name, Telegram @username, Phone & Player Photos. Note: Arriving over 10 minutes late results in an automatic Lose.`
            : `လက်ရှိဖွင့်ထားတဲ့ ပြိုင်ပွဲက "${active[0].title}" (${active[0].game} • ဆုကြေး ${active[0].prizePool}) ဖြစ်ပါတယ်။ Tournaments စာမျက်နှာမှာ Squad Logo, နာမည်, Leader TG @username, ဖုန်းနဲ့ ကစားသမားပုံတွေတင်ပြီး စာရင်းသွင်းနိုင်ပါတယ်။ သတ်မှတ်ချိန် ၁၀ မိနစ်ထက် နောက်ကျရင် Auto Lose ဖြစ်ပါမယ်။`)
        : (isEn
            ? 'There is currently no active tournament announced. Once Admin posts a new tournament banner & prize pool, the registration form will automatically appear on the Tournaments page.'
            : 'လက်ရှိမှာ ပြိုင်ပွဲအသစ် ကြေညာထားခြင်း မရှိသေးပါ။ Admin ဘက်က ပြိုင်ပွဲပုံနဲ့ ဆုကြေးတင်ပြီး ကြေညာလိုက်တာနဲ့ Tournaments စာမျက်နှာအောက်မှာ ဖောင်တင်ဖို့ အလိုအလျောက် ပေါ်လာပါမယ်။'),
      escalated: false,
      engine: 'TCG Smart Assistant',
    };
  }

  if (/live|တိုက်ရိုက်|youtube|tiktok|facebook/i.test(lower)) {
    return {
      reply: isEn
        ? 'You can watch official MLBB/PUBG matches live on the Live Arena page, send real-time comments, and share the match directly to TikTok, Messenger, or Telegram.'
        : 'Live Arena စာမျက်နှာမှာ MLBB / PUBG ပြိုင်ပွဲတွေကို တိုက်ရိုက်ကြည့်ရှုနိုင်ပြီး Comment ရေးတာ၊ TikTok / Messenger / Telegram ကို တိုက်ရိုက် Share တာတွေ လုပ်နိုင်ပါတယ်။ Profile Settings ထဲမှာ Live Notification ဖွင့်ထားရင် ပွဲစတာနဲ့ အလိုအလျောက် အသိပေးပါမယ်။',
      escalated: false,
      engine: 'TCG Smart Assistant',
    };
  }

  return {
    reply: isEn
      ? 'Welcome to TIV4 Gaming Shop Support! Ask me about Diamond/UC prices, how to top up, active tournaments, rules, or live broadcasts. If you need direct Admin help for a payment or account issue, just type "Admin".'
      : 'TIV4 Gaming Shop အကူအညီစင်တာမှ ကြိုဆိုပါတယ်။ Diamond/UC ဈေးနှုန်း၊ ငွေလွှဲဝယ်ယူပုံ၊ ပြိုင်ပွဲစာရင်းသွင်းပုံနဲ့ စည်းကမ်းချက်တွေကို မေးမြန်းနိုင်ပါတယ်။ ငွေလွှဲပြဿနာ သို့မဟုတ် Admin နဲ့ တိုက်ရိုက်ပြောချင်ရင် "Admin" လို့ ရေးပို့ပေးပါ။',
    escalated: false,
    engine: 'TCG Smart Assistant',
  };
}

module.exports = { generateSupportReply, detectEscalationIntent };
