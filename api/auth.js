import { getPasswordRecord, setPassword, verifyPassword, createSession, clearSession, isAuthed } from './_auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const record = await getPasswordRecord();
    if (req.method === 'GET') {
      return res.status(200).json({ setup: !!record, authed: record ? await isAuthed(req) : false });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const password = String(body.password || '');
    if (body.action === 'logout') { clearSession(res); return res.status(200).json({ ok: true }); }
    if (body.action === 'setup') {
      if (record) return res.status(409).json({ error: 'password already set' });
      if (password.length < 6) return res.status(400).json({ error: 'كلمة السر لازم تكون 6 حروف أو أرقام على الأقل' });
      await setPassword(password);
      await createSession(res);
      return res.status(200).json({ ok: true });
    }
    if (body.action === 'login') {
      if (!record) return res.status(409).json({ error: 'password not set' });
      if (!verifyPassword(password, record)) return res.status(401).json({ error: 'كلمة السر غلط' });
      await createSession(res);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
