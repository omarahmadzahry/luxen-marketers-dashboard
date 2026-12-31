import { put, head } from '@vercel/blob';

const ALLOWED_ORIGINS = ['https://luxen-eg.myeasyorders.com','https://luxen-marketers-dashboard.vercel.app'];

function cors(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function clean(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max || 200);
}

function normalizePhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  return d;
}

function safeKey(v) {
  return String(v || 'بدون-مصدر').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 80) || 'بدون-مصدر';
}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  if (req.headers.origin && !ALLOWED_ORIGINS.includes(req.headers.origin)) {
    return res.status(403).json({ error: 'origin not allowed' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const name = clean(body.name, 120);
    const phoneRaw = clean(body.phone, 40);
    const phone = normalizePhone(phoneRaw);
    const activity = clean(body.activity, 120);
    const country = clean(body.country, 80);
    const utmSource = clean(body.utm_source, 80) || 'بدون مصدر';
    if (!name || phone.length < 7) return res.status(400).json({ error: 'name and phone are required' });
    const pathname = 'leads/' + safeKey(utmSource) + '/' + phone + '.json';
    try {
      const existing = await head(pathname);
      if (existing) return res.status(200).json({ ok: true, duplicate: true });
    } catch (e) {}
    const record = {
      name: name,
      phone: phoneRaw,
      phone_normalized: phone,
      activity: activity,
      country: country,
      utm_source: utmSource,
      created_at: new Date().toISOString()
    };
    await put(pathname, JSON.stringify(record), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: false
    });
    return res.status(200).json({ ok: true, duplicate: false });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
