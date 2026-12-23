import { requireUser } from './auth.js';

const TABLE = 'villa_votes';
function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase environment variables are missing');
  return { url: url.replace(/\/$/, ''), key };
}
async function query(path, options = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, { ...options, headers: { apikey: key, ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', ...(options.headers || {}) } });
  if (!response.ok) throw new Error(await response.text());
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}
async function getVotes(userId) {
  const rows = await query(`${TABLE}?select=property_id,name,user_id,created_at&order=created_at.asc`);
  const votes = {}, own = [];
  for (const row of rows) {
    (votes[row.property_id] ||= []).push({ name: row.name, at: row.created_at });
    if (userId && row.user_id === userId) own.push(row.property_id);
  }
  return { votes, own };
}
export default async function handler(req, res) {
  try {
    const user = await requireUser(req);
    if (req.method === 'GET') return res.status(200).json(await getVotes(user?.id));
    const allowed = new Set(['greato', 'mountain', 'panoramic', 'wise', 'montere', 'bigg', 'captain', 'troy', 'pikes', 'happy9', 'mobill']);
    const propertyId = req.body?.propertyId;
    if (!allowed.has(propertyId)) return res.status(400).json({ error: 'Invalid property' });
    if (!user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนโหวต' });
    if (req.method === 'POST') {
      await query(TABLE, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ property_id: propertyId, user_id: user.id, name: user.username }) });
      return res.status(200).json(await getVotes(user.id));
    }
    if (req.method === 'DELETE') {
      await query(`${TABLE}?property_id=eq.${encodeURIComponent(propertyId)}&user_id=eq.${encodeURIComponent(user.id)}`, { method: 'DELETE' });
      return res.status(200).json(await getVotes(user.id));
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    if (error.message?.includes('23505')) return res.status(409).json({ error: 'บัญชีนี้โหวตที่พักนี้แล้ว' });
    console.error(error);
    return res.status(500).json({ error: 'Vote service is unavailable' });
  }
}
