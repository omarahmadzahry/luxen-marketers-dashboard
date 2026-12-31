import { put, head } from '@vercel/blob';
import crypto from 'node:crypto';

const PASSWORD_PATH = 'settings/password.json';
const COOKIE = 'luxen_session';
const MAX_AGE = 60 * 60 * 24 * 30;

async function readJson(pathname) {
  try {
    const meta = await head(pathname);
    const r = await fetch(meta.url + '?t=' + Date.now());
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

export async function getPasswordRecord() { return readJson(PASSWORD_PATH); }

export async function setPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  await put(PASSWORD_PATH, JSON.stringify({ salt: salt, hash: hash, created_at: new Date().toISOString() }), {
    access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false
  });
}

export function verifyPassword(password, record) {
  if (!record || !record.salt || !record.hash) return false;
  const hash = crypto.scryptSync(password, record.salt, 64);
  const saved = Buffer.from(record.hash, 'hex');
  return hash.length === saved.length && crypto.timingSafeEqual(hash, saved);
}

export async function createSession(res) {
  const token = crypto.randomBytes(32).toString('hex');
  await put('settings/sessions/' + token + '.json', JSON.stringify({ created_at: new Date().toISOString(), expires_at: Date.now() + MAX_AGE * 1000 }), {
    access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false
  });
  res.setHeader('Set-Cookie', COOKIE + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + MAX_AGE);
}

export function clearSession(res) {
  res.setHeader('Set-Cookie', COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
}

export async function isAuthed(req) {
  const cookie = String(req.headers.cookie || '');
  const match = cookie.match(new RegExp(COOKIE + '=([a-f0-9]{64})'));
  if (!match) return false;
  const session = await readJson('settings/sessions/' + match[1] + '.json');
  return !!(session && session.expires_at && session.expires_at > Date.now());
}
