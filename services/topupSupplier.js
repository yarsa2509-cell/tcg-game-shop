const crypto = require('crypto');

async function deliverTopUpOrder(order, env) {
  const mode = String(env.supplierMode || 'manual_verified').toLowerCase();
  if (mode !== 'live_api' || !env.supplierApiUrl || !env.supplierApiKey) {
    return { ok: true, mode: 'manual_verified', supplierRef: `MAN-${Date.now().toString().slice(-6)}` };
  }
  const provider = String(env.supplierProvider || 'moogold').toLowerCase();

  if (provider === 'moogold') {
    const partnerId = String(env.supplierUserId || '').trim();
    const secretKey = String(env.supplierApiKey || '').trim();
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const apiPath = 'order/create_order';
    const payloadStr = JSON.stringify({
      path: apiPath,
      data: {
        category: '1',
        'product-id': String(order.supplierSku || order.packageId),
        quantity: String(order.quantity || 1),
        'User ID': String(order.gameId),
        ...(order.serverId ? { 'Server ID': String(order.serverId) } : {}),
      },
      partnerOrderId: order.id,
    });
    const authSig = crypto.createHmac('sha256', secretKey).update(payloadStr + timestamp + apiPath).digest('hex');
    const basicAuth = Buffer.from(`${partnerId}:${secretKey}`).toString('base64');
    const res = await fetch(env.supplierApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuth}`, timestamp, auth: authSig },
      body: payloadStr,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.err_code) throw new Error(data.err_message || data.message || `MooGold HTTP ${res.status}`);
    return { ok: true, mode: 'live_api', supplierRef: String(data.order_id || `MG-${Date.now().toString().slice(-6)}`) };
  }

  if (provider === 'smileone') {
    const uid = String(env.supplierUserId || '').trim();
    const email = String(env.supplierApiSecret || '').trim();
    const mKey = String(env.supplierApiKey || '').trim();
    const time = Math.floor(Date.now() / 1000);
    const params = { uid, email, userid: String(order.gameId), zoneid: String(order.serverId || ''), product: order.gameKey === 'freefire' ? 'freefire' : 'mobilelegends', productid: String(order.supplierSku || order.packageId), time: String(time) };
    const sorted = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + `&${mKey}`;
    const sign = crypto.createHash('md5').update(crypto.createHash('md5').update(sorted).digest('hex')).digest('hex');
    const res = await fetch(env.supplierApiUrl, { method: 'POST', body: new URLSearchParams({ ...params, sign }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || (data.status && Number(data.status) !== 200)) throw new Error(data.message || `Smile.One HTTP ${res.status}`);
    return { ok: true, mode: 'live_api', supplierRef: String(data.order_id || `SM-${Date.now().toString().slice(-6)}`) };
  }

  if (provider === 'digiflazz') {
    const username = String(env.supplierUserId || '').trim();
    const apiKey = String(env.supplierApiKey || '').trim();
    const sign = crypto.createHash('md5').update(`${username}${apiKey}${order.id}`).digest('hex');
    const res = await fetch(env.supplierApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, buyer_sku_code: String(order.supplierSku || order.packageId), customer_no: order.serverId ? `${order.gameId}${order.serverId}` : String(order.gameId), ref_id: order.id, sign }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.data?.status === 'Gagal') throw new Error(data.data?.message || `Digiflazz HTTP ${res.status}`);
    return { ok: true, mode: 'live_api', supplierRef: String(data.data?.sn || order.id) };
  }

  const res = await fetch(env.supplierApiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.supplierApiKey}` },
    body: JSON.stringify({ orderId: order.id, game: order.gameKey, sku: order.supplierSku || order.packageId, playerId: order.gameId, serverId: order.serverId || '', quantity: order.quantity || 1 }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || `Supplier HTTP ${res.status}`);
  return { ok: true, mode: 'live_api', supplierRef: String(data.ref || order.id) };
}

module.exports = { deliverTopUpOrder };
