async function callGroq(messages, env) {
  const apiKey = String(env.groqApiKey || '').trim();
  const model = String(env.groqModel || 'llama-3.3-70b-versatile').trim();
  if (!apiKey) throw new Error('GROQ_API_KEY missing');
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.45, max_tokens: 420 }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Groq HTTP ${res.status}`);
  return data.choices?.[0]?.message?.content?.trim() || '';
}

async function generateSupportReply({ userText, history, userName, lang, dbSummary }, env) {
  const sysPrompt = `You are TIVO Gaming Shop Official AI Assistant (v12.0). Reply concisely and politely in the user's language (Burmese, Thai, or English). Store games: ${dbSummary.games}. Payments: KBZPay, WavePay, AYA Pay, CB Pay, Krungthai Bank QR (THB), Visa Card, TIVO Wallet. Features: Top-Up, Live Arena, Official Tournaments, Wager Arena (MLBB 1vs1-5vs5, PUBG 1vs1-4vs4).`;
  const msgs = [{ role: 'system', content: sysPrompt }];
  (history || []).slice(-6).forEach((m) => msgs.push({ role: m.sender === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 400) }));
  msgs.push({ role: 'user', content: `[Customer: ${userName || 'Member'}] ${userText}` });
  try {
    const reply = await callGroq(msgs, env);
    if (reply) return { ok: true, text: reply };
  } catch (_) {}
  const fb = lang === 'th' ? 'ทีมงาน TIVO ได้รับข้อความของคุณแล้วและจะตอบกลับโดยเร็วที่สุด' : lang === 'en' ? 'Thank you for contacting TIVO Gaming Shop. Our team will respond shortly.' : 'TIVO Gaming Shop သို့ ဆက်သွယ်ပေးသည့်အတွက် ကျေးဇူးတင်ပါသည်။ ဝန်ဆောင်မှုအဖွဲ့မှ အမြန်ဆုံး ပြန်လည်ဖြေကြားပေးပါမည်။';
  return { ok: false, text: fb };
}

async function testGroqConnection(env) {
  try { return { ok: true, reply: await callGroq([{ role: 'user', content: 'Reply OK' }], env), model: env.groqModel || 'llama-3.3-70b-versatile' }; }
  catch (e) { return { ok: false, error: e.message }; }
}

module.exports = { generateSupportReply, testGroqConnection };
