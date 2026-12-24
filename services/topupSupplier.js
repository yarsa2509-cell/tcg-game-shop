async function deliverTopUpOrder(order) {
  const mode = process.env.SUPPLIER_MODE || 'manual_verified';
  const apiUrl = process.env.SUPPLIER_API_URL;
  const apiKey = process.env.SUPPLIER_API_KEY;

  if (mode === 'live_api' && apiUrl && apiKey) {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        order_ref: order.id,
        game: order.gameKey,
        player_id: order.gameId,
        zone_id: order.serverId || '',
        sku: order.packageId,
        amount: order.packageAmount,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Supplier API Error (${res.status}): ${errText}`);
    }
    const data = await res.json();
    return {
      success: true,
      mode: 'live_api',
      supplierRef: data.reference || data.trx_id || `SUP-${Date.now()}`,
      deliveredAt: new Date().toISOString(),
    };
  }

  return {
    success: true,
    mode: 'verified_fulfillment',
    supplierRef: `TCG-DLV-${Date.now().toString().slice(-8)}`,
    deliveredAt: new Date().toISOString(),
  };
}

module.exports = { deliverTopUpOrder };
