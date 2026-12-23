const TABLE = 'villa_votes';

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase environment variables are missing');
  return { url: url.replace(/\/$/, ''), key };
}

async function query(path, options = {}) {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }),
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(await response.text());
  return response.status === 204 ? null : response.json();
}

async function getVotes() {
  const rows = await query(`${TABLE}?select=property_id,name,created_at&order=created_at.asc`);
  return rows.reduce((all, row) => {
    (all[row.property_id] ||= []).push({ name: row.name, at: row.created_at });
    return all;
  }, {});
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') return res.status(200).json(await getVotes());
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { propertyId, name } = req.body || {};
    const allowed = new Set(['greato', 'mountain', 'panoramic', 'wise', 'montere', 'bigg', 'captain', 'troy', 'pikes', 'happy9', 'mobill']);
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 40) : '';
    if (!allowed.has(propertyId) || !cleanName) return res.status(400).json({ error: 'Invalid vote' });

    const existing = await query(`${TABLE}?property_id=eq.${encodeURIComponent(propertyId)}&name=eq.${encodeURIComponent(cleanName)}&select=id`);
    if (existing.length) return res.status(409).json({ error: 'This name already voted for this villa' });

    await query(TABLE, {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ property_id: propertyId, name: cleanName }),
    });
    return res.status(200).json(await getVotes());
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Vote service is unavailable' });
  }
}

