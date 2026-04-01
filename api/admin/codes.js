import { kv } from '@vercel/kv';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ success: false, message: 'Method not allowed' });

  const { password } = req.query;
  if (password !== ADMIN_PASSWORD) return res.status(403).json({ success: false, message: '密码错误' });

  const allCodes = await kv.smembers('codes:list');
  const codes = [];

  for (const c of allCodes) {
    const d = await kv.get(`codes:${c}`);
    if (d) codes.push(d);
  }

  codes.sort((a, b) => new Date(b.created) - new Date(a.created));

  const summary = {
    total: codes.length,
    used: codes.filter(c => c.devices.length > 0).length,
    unused: codes.filter(c => c.devices.length === 0).length,
    revoked: codes.filter(c => !c.active).length,
    revenue: codes.filter(c => c.devices.length > 0).reduce((s, c) => s + (c.price || 0), 0),
  };

  return res.json({ success: true, summary, codes });
}
