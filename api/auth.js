import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const TABLE_USERS = 'villa_users';
const TABLE_SESSIONS = 'villa_sessions';
const hash = value => createHash('sha256').update(value).digest('hex');

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase environment variables are missing');
  return { url: url.replace(/\/$/, ''), key };
}

async function db(path, options = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!response.ok) throw new Error(await response.text());
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

function validUsername(value) { return typeof value === 'string' && /^[A-Za-z0-9]{3,24}$/.test(value.trim()); }
function safeEqual(a, b) {
  const left = Buffer.from(a, 'hex'), right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}
function sessionToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}
export async function requireUser(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const rows = await db(`${TABLE_SESSIONS}?token_hash=eq.${hash(token)}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=user_id,${TABLE_USERS}(username)&limit=1`);
  return rows[0] ? { id: rows[0].user_id, username: rows[0][TABLE_USERS]?.username } : null;
}

export default async function handler(req, res) {
  try {
    const { action, username, password } = req.body || {};
    if (req.method === 'GET') {
      const user = await requireUser(req);
      return res.status(200).json({ user: user ? { username: user.username } : null });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (action === 'logout') {
      const token = sessionToken(req);
      if (token) await db(`${TABLE_SESSIONS}?token_hash=eq.${hash(token)}`, { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }
    if (!validUsername(username) || typeof password !== 'string' || !/^[A-Za-z0-9]{6,32}$/.test(password))
      return res.status(400).json({ error: 'ใช้ชื่อผู้ใช้อย่างน้อย 3 ตัว และรหัสผ่านอย่างน้อย 6 ตัว' });
    const cleanUsername = username.trim();
    let user;
    if (action === 'register') {
      const salt = randomBytes(16).toString('hex');
      const passwordHash = scryptSync(password, salt, 64).toString('hex');
      const rows = await db(TABLE_USERS, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ username: cleanUsername, password_hash: `${salt}:${passwordHash}` }) });
      user = rows[0];
    } else if (action === 'login') {
      const rows = await db(`${TABLE_USERS}?username=eq.${encodeURIComponent(cleanUsername)}&select=id,username,password_hash&limit=1`);
      const record = rows[0];
      if (!record) return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      const [salt, expected] = record.password_hash.split(':');
      const actual = scryptSync(password, salt, 64).toString('hex');
      if (!safeEqual(actual, expected)) return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      user = record;
    } else return res.status(400).json({ error: 'Unknown action' });

    const token = randomBytes(32).toString('base64url');
    const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    await db(TABLE_SESSIONS, { method: 'POST', body: JSON.stringify({ user_id: user.id, token_hash: hash(token), expires_at: expires }) });
    return res.status(200).json({ token, user: { username: user.username } });
  } catch (error) {
    if (error.message?.includes('23505')) return res.status(409).json({ error: 'ชื่อนี้มีคนใช้แล้ว ลองชื่ออื่นได้เลย' });
    console.error(error);
    return res.status(500).json({ error: 'ระบบบัญชีขัดข้อง กรุณาลองอีกครั้ง' });
  }
}
