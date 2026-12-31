import { list } from '@vercel/blob';
import { isAuthed } from './_auth.js';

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
  res.setHeader('Cache-Control', 'no-store');
  if (!(await isAuthed(req))) return res.status(401).json({ error: 'unauthorized' });
  try {
    const leads = await readAll('leads/');
    const orders = await readAll('orders/');
    const makerSettings = await readAll('settings/makers/');
    const rates = {};
    for (const s of makerSettings) {
      if (s && s.utm_source) rates[s.utm_source] = Number(s.commission_rate);
    }
    const bySource = {};
    function entry(src) {
      if (!bySource[src]) bySource[src] = {
        utm_source: src, leads: 0, orders: 0, total: 0,
        subscribed: 0, cancelled: 0, new_count: 0,
        commission_rate: (src in rates && Number.isFinite(rates[src])) ? rates[src] : 20,
        total_commission: 0, subscription_rate: 0,
        last_lead_at: null, last_customer: null, customers: []
      };
      return bySource[src];
    }
    leads.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    for (const lead of leads) {
      const m = entry(lead.utm_source || 'بدون مصدر');
      const status = lead.status || 'جديد';
      const amount = status === 'اشترك وقفل البيع' ? (Number(lead.amount) || 0) : null;
      const commission = status === 'اشترك وقفل البيع' ? (amount * m.commission_rate / 100) : 0;
      m.leads += 1;
      if (status === 'اشترك وقفل البيع') m.subscribed += 1;
      else if (status === 'كنسل') m.cancelled += 1;
      else m.new_count += 1;
      m.total_commission += commission;
      m.customers.push({
        name: lead.name, phone: lead.phone, phone_normalized: lead.phone_normalized || String(lead.phone || '').replace(/\D/g, ''),
        activity: lead.activity, country: lead.country, created_at: lead.created_at,
        status: status, amount: amount, commission: commission
      });
      if (!m.last_lead_at || lead.created_at > m.last_lead_at) { m.last_lead_at = lead.created_at; m.last_customer = lead.name; }
    }
    for (const o of orders) {
      const m = entry(o.utm_source || 'بدون مصدر');
      m.orders += 1;
    }
    const marketers = Object.values(bySource);
    for (const m of marketers) {
      m.total = m.leads;
      m.subscription_rate = m.leads ? Math.round(m.subscribed * 1000 / m.leads) / 10 : 0;
      m.total_commission = Math.round(m.total_commission * 100) / 100;
      for (const c of m.customers) c.commission = Math.round(c.commission * 100) / 100;
    }
    marketers.sort((a, b) => b.leads - a.leads || String(b.last_lead_at || '').localeCompare(String(a.last_lead_at || '')));
    return res.status(200).json({
      total_leads: leads.length,
      total_orders: orders.length,
      total_marketers: marketers.filter(m => m.leads > 0).length,
      marketers: marketers,
      updated_at: new Date().toISOString()
    });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
