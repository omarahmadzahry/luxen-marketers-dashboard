import { put } from '@vercel/blob';

function pick(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
  }
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object') {
      const found = pick(v, keys);
      if (found !== null) return found;
    }
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method === 'GET') return res.status(200).json({ ok: true });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const orderId = String(pick(body, ['order_id', 'orderId', 'id', 'order_number']) || Date.now());
    const utmSource = pick(body, ['utm_source', 'utmSource', 'campaign_source', 'source_campaign']);
    const utmCampaign = pick(body, ['utm_campaign', 'utmCampaign', 'campaign_name']);
    const record = {
      order_id: orderId,
      utm_source: utmSource ? String(utmSource) : 'بدون مصدر',
      utm_campaign: utmCampaign ? String(utmCampaign) : null,
      total: pick(body, ['total', 'total_price', 'amount']),
      status: pick(body, ['status', 'order_status']),
      created_at: pick(body, ['created_at', 'createdAt']) || new Date().toISOString(),
      received_at: new Date().toISOString(),
      payload: body
    };
    await put('orders/' + orderId + '.json', JSON.stringify(record), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true
    });
    return res.status(200).json({ ok: true, order_id: orderId, utm_source: record.utm_source });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
