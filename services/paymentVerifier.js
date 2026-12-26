const crypto = require('crypto');

function computeSlipHash(slipDataUrl) {
  if (!slipDataUrl || typeof slipDataUrl !== 'string') return null;
  return crypto.createHash('sha256').update(slipDataUrl).digest('hex');
}

function analyzePaymentSubmission({ gameId, pkg, bankKey, txnId, senderName, slipBase64, isVisaCard, amountMmk }, existingRecords) {
  const hardErrors = [];
  const fraudFlags = [];
  let matchedRecord = null;

  if (!gameId || String(gameId).trim().length < 3) hardErrors.push('Game ID / Account ID မှန်ကန်စွာ ထည့်ပါ။');
  const effectiveAmount = Number(amountMmk || pkg?.priceMmk || 0);
  if (!effectiveAmount || effectiveAmount <= 0) hardErrors.push('Package သို့မဟုတ် ငွေပမာဏ ရွေးချယ်ပါ။');
  if (!bankKey) hardErrors.push('ငွေလွှဲဘဏ် ရွေးချယ်ပါ။');
  const cleanTxn = String(txnId || '').trim().toUpperCase().replace(/\s+/g, '');
  if (cleanTxn.length < 4) hardErrors.push('Transaction ID (အနည်းဆုံး ၄ လုံး) မှန်ကန်စွာ ထည့်ပါ။');
  if (!senderName || String(senderName).trim().length < 2) hardErrors.push('ငွေလွှဲသူ အမည် ထည့်ပါ။');
  if (!isVisaCard && (!slipBase64 || !slipBase64.startsWith('data:image/'))) {
    hardErrors.push('ငွေလွှဲပြေစာ (Payment Slip) အစစ် မဖြစ်မနေ တင်ရပါမည်။');
  }
  if (hardErrors.length) return { ok: false, hardErrors, suspicious: false, fraudFlags: [], matchedRecord: null, cleanTxn, slipHash: null };

  const slipHash = slipBase64 ? computeSlipHash(slipBase64) : null;
  const list = Array.isArray(existingRecords) ? existingRecords : [];

  const dupTxn = list.find((o) => o.txnId && String(o.txnId).trim().toUpperCase() === cleanTxn && o.status !== 'REJECTED');
  if (dupTxn) {
    fraudFlags.push({ code: 'DUPLICATE_TXN_ID', severity: 'HIGH', label: `Transaction ID (${cleanTxn}) သည် ယခင်မှတ်တမ်း ${dupTxn.id} တွင် သုံးပြီးသားဖြစ်နေသည်` });
    matchedRecord = matchedRecord || dupTxn;
  }

  const dupSlip = slipHash ? list.find((o) => o.slipHash && o.slipHash === slipHash && o.status !== 'REJECTED') : null;
  if (dupSlip) {
    fraudFlags.push({ code: 'DUPLICATE_SLIP_IMAGE', severity: 'CRITICAL', label: `ပြေစာဓာတ်ပုံ Hash သည် ယခင်မှတ်တမ်း ${dupSlip.id} နှင့် ၁၀၀% တူညီနေသည်` });
    matchedRecord = matchedRecord || dupSlip;
  }

  if (/^([A-Z0-9])\1{4,}$/.test(cleanTxn) || /^(12345|123456|00000|99999|TEST|FAKE|ABCDE)/.test(cleanTxn)) {
    fraudFlags.push({ code: 'SUSPICIOUS_TXN_PATTERN', severity: 'HIGH', label: `Transaction ID ပုံစံ (${cleanTxn}) သည် အတု/စမ်းသပ်နံပါတ် ပုံစံဖြစ်နေသည်` });
  }

  if (!isVisaCard && slipBase64 && slipBase64.length < 6800) {
    fraudFlags.push({ code: 'LOW_RES_OR_FAKE_SLIP', severity: 'MEDIUM', label: 'ပြေစာပုံဖိုင်အရွယ်အစား အလွန်သေးငယ်နေသည်' });
  }

  const cleanGid = String(gameId || '').trim().toUpperCase();
  if (/^([0-9A-Z])\1{4,}$/.test(cleanGid) || /^(12345|123456|1234567|00000|99999|TEST|FAKE|ADMIN|DEMO)/.test(cleanGid)) {
    fraudFlags.push({ code: 'SUSPICIOUS_GAME_ID', severity: 'HIGH', label: `Game ID (${cleanGid}) သည် အတု/စမ်းသပ် ID ပုံစံ ဖြစ်နေသည်` });
  }

  if (!isVisaCard && effectiveAmount >= 300000) {
    fraudFlags.push({ code: 'HIGH_VALUE_REVIEW', severity: 'INFO', label: `ပမာဏကြီးမားသော လွှဲငွေ (${effectiveAmount.toLocaleString()} MMK) — Admin စစ်ဆေးရန်` });
  }

  const suspicious = fraudFlags.some((f) => ['CRITICAL', 'HIGH', 'MEDIUM'].includes(f.severity));
  return {
    ok: true,
    hardErrors: [],
    suspicious,
    fraudFlags,
    matchedRecord: matchedRecord ? {
      id: matchedRecord.id, userId: matchedRecord.userId,
      userName: matchedRecord.userName || matchedRecord.senderName || '',
      txnId: matchedRecord.txnId, amountMmk: matchedRecord.amountMmk || matchedRecord.priceMmk || 0,
      slipUrl: matchedRecord.slipUrl || null, status: matchedRecord.status, createdAt: matchedRecord.createdAt,
    } : null,
    cleanTxn,
    slipHash,
  };
}

module.exports = { computeSlipHash, analyzePaymentSubmission };
