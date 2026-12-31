import { list } from '@vercel/blob';

export default async function handler(req, res) {
  try {
    const { blobs } = await list({ prefix: 'orders/', limit: 1000 });
    const orders = [];
    for (const blob of blobs) {
      try {
        const r = await fetch(blob.url + '?t=' + Date.now());
        if (r.ok) orders.push(await r.json());
      } catch (e) {}
    }
    const bySource = {};
    for (const o of orders) {
      const src = o.utm_source || 'بدون مصدر';
      if (!bySource[src]) bySource[src] = { utm_source: src, orders: 0, total: 0, last_order_at: null };
      bySource[src].orders += 1;
      bySource[src].total += Number(o.total) || 0;
      const at = o.created_at || o.received_at;
      if (at && (!bySource[src].last_order_at || at > bySource[src].last_order_at)) bySource[src].last_order_at = at;
    }
    const marketers = Object.values(bySource).sort((a, b) => b.orders - a.orders);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ total_orders: orders.length, marketers, updated_at: new Date().toISOString() });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
