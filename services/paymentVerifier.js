const crypto = require('crypto');

function computeSlipHash(slipDataUrl) {
  if (!slipDataUrl || typeof slipDataUrl !== 'string') return null;
  return crypto.createHash('sha256').update(slipDataUrl).digest('hex');
}

function validateOrderSubmission({ gameId, serverId, pkg, bankKey, txnId, senderName, slipBase64, isVisaCard }, existingOrders) {
  const errors = [];
  if (!gameId || String(gameId).trim().length < 4) {
    errors.push('Game ID / Account ID မှန်ကန်စွာ ထည့်ပါ။');
  }
  if (!pkg || !pkg.id || !pkg.priceMmk) {
    errors.push('ဝယ်ယူမည့် Package သို့မဟုတ် ငွေပမာဏ ရွေးချယ်ပါ။');
  }
  if (!bankKey) {
    errors.push('ငွေပေးချေမည့် ဘဏ် (KBZPay / WavePay / AYA Pay / CB Pay / Krungthai / Visa) ကို ရွေးချယ်ပါ။');
  }
  const cleanTxn = String(txnId || '').trim().toUpperCase();
  if (cleanTxn.length < 5) {
    errors.push('Transaction ID / Reference No. (အနည်းဆုံး ၅ လုံး) မှန်ကန်စွာ ထည့်ပါ။');
  }
  if (!senderName || String(senderName).trim().length < 2) {
    errors.push('ငွေလွှဲသူ / ကတ်ပိုင်ရှင် အမည် ထည့်ပါ။');
  }

  // Bank transfers (MMK incl. AYA Pay, and THB Krungthai) strictly require real payment slip screenshot
  if (!isVisaCard && (!slipBase64 || !slipBase64.startsWith('data:image/'))) {
    errors.push('ငွေလွှဲပြေစာ (Payment Slip Screenshot) အစစ် မဖြစ်မနေ တင်ရပါမည်။');
  }

  const duplicateTxn = (existingOrders || []).find(
    (o) => o.txnId && o.txnId.toUpperCase() === cleanTxn && o.status !== 'REJECTED'
  );
  if (duplicateTxn) {
    errors.push(`Transaction ID (${cleanTxn}) ကို ယခင်အော်ဒါတွင် သုံးပြီးသားဖြစ်ပါသည်။ ပြေစာအဟောင်း ပြန်သုံးခွင့်မရှိပါ။`);
  }

  const slipHash = slipBase64 ? computeSlipHash(slipBase64) : null;
  const duplicateSlip = slipHash
    ? (existingOrders || []).find((o) => o.slipHash === slipHash && o.status !== 'REJECTED')
    : null;
  if (duplicateSlip) {
    errors.push('ဤငွေလွှဲပြေစာဓာတ်ပုံကို ယခင်အော်ဒါတွင် တင်ပြီးသားဖြစ်နေပါသည်။ ငွေအစစ်လွှဲထားသော ပြေစာအသစ်သာ တင်ပါ။');
  }

  return { ok: errors.length === 0, errors, cleanTxn, slipHash };
}

module.exports = { computeSlipHash, validateOrderSubmission };
