import { kv } from '@vercel/kv';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, message: 'Method not allowed' });

  const { password, code } = req.body;
  if (password !== ADMIN_PASSWORD) return res.status(403).json({ success: false, message: '密码错误' });
  if (!code) return res.status(400).json({ success: false, message: '缺少激活码' });

  const key = `codes:${code.toUpperCase()}`;
  const codeData = await kv.get(key);
  if (!codeData) return res.json({ success: false, message: '激活码不存在' });

  codeData.active = false;
  await kv.set(key, codeData);
  await updateStats();

  return res.json({ success: true, message: `已作废激活码 ${code}` });
}

async function updateStats() {
  const allCodes = await kv.smembers('codes:list');
  let total = allCodes.length, activated = 0, revenue = 0;
  for (const c of allCodes) {
    const d = await kv.get(`codes:${c}`);
    if (d) {
      if (d.devices && d.devices.length > 0) activated++;
      revenue += (d.devices && d.devices.length > 0 ? d.price || 0 : 0);
    }
  }
  await kv.set('codes:stats', { total, activated, revenue });
}
