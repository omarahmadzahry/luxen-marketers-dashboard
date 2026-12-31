import { put, head } from '@vercel/blob';
import { isAuthed } from './_auth.js';

const STATUSES = ['جديد', 'اشترك وقفل البيع', 'كنسل'];

function safeKey(v) {
  return String(v || 'بدون-مصدر').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 80) || 'بدون-مصدر';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  if (!(await isAuthed(req))) return res.status(401).json({ error: 'unauthorized' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const status = String(body.status || '');
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'invalid status' });
    const phone = String(body.phone_normalized || body.phone || '').replace(/\D/g, '');
    const utmSource = String(body.utm_source || 'بدون مصدر');
    if (!phone) return res.status(400).json({ error: 'phone required' });
    const pathname = 'leads/' + safeKey(utmSource) + '/' + phone + '.json';
    const meta = await head(pathname);
    const r = await fetch(meta.url + '?t=' + Date.now());
    if (!r.ok) return res.status(404).json({ error: 'lead not found' });
    const record = await r.json();
    record.status = status;
    record.amount = status === 'اشترك وقفل البيع' ? (Number(body.amount) || 0) : null;
    record.updated_at = new Date().toISOString();
    await put(pathname, JSON.stringify(record), {
      access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true
    });
    return res.status(200).json({ ok: true, status: record.status, amount: record.amount });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
