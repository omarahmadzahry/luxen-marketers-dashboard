import { list } from '@vercel/blob';

async function readAll(prefix) {
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: prefix, limit: 1000, cursor: cursor });
    for (const blob of page.blobs) {
      try {
        const r = await fetch(blob.url + '?t=' + Date.now());
        if (r.ok) out.push(await r.json());
      } catch (e) {}
    }
    cursor = page.cursor;
  } while (cursor);
  return out;
}

export default async function handler(req, res) {
  try {
    const leads = await readAll('leads/');
    const orders = await readAll('orders/');
    const bySource = {};
    function entry(src) {
      if (!bySource[src]) bySource[src] = { utm_source: src, leads: 0, orders: 0, total: 0, last_lead_at: null, last_customer: null, customers: [] };
      return bySource[src];
    }
    leads.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    for (const lead of leads) {
      const m = entry(lead.utm_source || 'بدون مصدر');
      m.leads += 1;
      m.customers.push({ name: lead.name, phone: lead.phone, activity: lead.activity, country: lead.country, created_at: lead.created_at });
      if (!m.last_lead_at || lead.created_at > m.last_lead_at) { m.last_lead_at = lead.created_at; m.last_customer = lead.name; }
    }
    for (const o of orders) {
      const m = entry(o.utm_source || 'بدون مصدر');
      m.orders += 1;
      m.total += Number(o.total) || 0;
    }
    const marketers = Object.values(bySource).sort((a, b) => b.leads - a.leads || b.orders - a.orders);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ total_leads: leads.length, total_orders: orders.length, marketers: marketers, updated_at: new Date().toISOString() });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
