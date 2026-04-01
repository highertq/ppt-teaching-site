import { kv } from '@vercel/kv';

const MAX_DEVICES = 5;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, message: 'Method not allowed' });

  const { code, deviceId } = req.body;
  if (!code || !deviceId) return res.status(400).json({ success: false, message: '缺少激活码或设备ID' });

  code = code.toUpperCase();
  const key = `codes:${code}`;

  const codeData = await kv.get(key);
  if (!codeData || !codeData.active) return res.json({ success: false, message: '激活码无效或已被作废' });

  if (codeData.devices.length >= MAX_DEVICES && !codeData.devices.includes(deviceId)) {
    return res.json({ success: false, message: `已达设备上限${MAX_DEVICES}台，请联系客服` });
  }

  if (!codeData.devices.includes(deviceId)) {
    codeData.devices.push(deviceId);
    await kv.set(key, codeData);
    await updateStats();
  }

  return res.json({ success: true, message: '激活成功！', code: codeData });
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
