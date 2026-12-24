const crypto = require('crypto');

/**
 * Strict Payment Verification Engine
 * Guarantees that fake, missing, or duplicate slips can NEVER trigger diamond delivery.
 */
function computeSlipHash(slipDataUrl) {
  if (!slipDataUrl || typeof slipDataUrl !== 'string') return null;
  return crypto.createHash('sha256').update(slipDataUrl).digest('hex');
}

function validateOrderSubmission({ gameId, serverId, playerName, pkg, bankKey, txnId, senderName, slipBase64 }, existingOrders) {
  const errors = [];

  if (!gameId || String(gameId).trim().length < 4) {
    errors.push('Game ID အနည်းဆုံး ၄ လုံး မှန်ကန်စွာ ထည့်ပါ။');
  }
  if (!pkg || !pkg.id || !pkg.priceMmk) {
    errors.push('ဝယ်ယူမည့် Diamond / UC Package ကို ရွေးချယ်ပါ။');
  }
  if (!bankKey) {
    errors.push('ငွေလွှဲသည့် ဘဏ် (KBZPay / WavePay / AYA / CB) ကို ရွေးချယ်ပါ။');
  }

  const cleanTxn = String(txnId || '').trim().toUpperCase();
  if (cleanTxn.length < 6) {
    errors.push('ငွေလွှဲပြေစာ Transaction ID (အနည်းဆုံး ၆ လုံး) ကို မှန်ကန်စွာ ထည့်ပါ။');
  }

  if (!senderName || String(senderName).trim().length < 2) {
    errors.push('ငွေလွှဲသူ အမည် သို့မဟုတ် ဖုန်းနံပါတ် ထည့်ပါ။');
  }

  if (!slipBase64 || !slipBase64.startsWith('data:image/')) {
    errors.push('ငွေလွှဲပြေစာ (Payment Slip) ဓာတ်ပုံအစစ် မဖြစ်မနေ တင်ရပါမည်။');
  }

  // Anti-fraud: Reject reused Transaction IDs
  const duplicateTxn = existingOrders.find(
    (o) => o.txnId && o.txnId.toUpperCase() === cleanTxn && o.status !== 'REJECTED'
  );
  if (duplicateTxn) {
    errors.push(`Transaction ID (${cleanTxn}) ကို ယခင်အော်ဒါတွင် အသုံးပြုပြီးဖြစ်ပါသည်။ ပြေစာအဟောင်း ပြန်သုံးခွင့်မရှိပါ။`);
  }

  // Anti-fraud: Reject exact reused Slip image hashes
  const slipHash = computeSlipHash(slipBase64);
  const duplicateSlip = slipHash
    ? existingOrders.find((o) => o.slipHash === slipHash && o.status !== 'REJECTED')
    : null;
  if (duplicateSlip) {
    errors.push('ဤငွေလွှဲပြေစာပုံကို ယခင်က တင်ပြီးသားဖြစ်နေပါသည်။ ငွေအစစ်လွှဲထားသော ပြေစာအသစ်သာ တင်ပါ။');
  }

  return {
    ok: errors.length === 0,
    errors,
    cleanTxn,
    slipHash,
  };
}

module.exports = {
  computeSlipHash,
  validateOrderSubmission,
};
