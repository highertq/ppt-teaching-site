import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ activated: false });

  const { code, deviceId } = req.body;
  if (!code || !deviceId) return res.json({ activated: false });

  const codeData = await kv.get(`codes:${code.toUpperCase()}`);
  if (!codeData || !codeData.active) return res.json({ activated: false });

  return res.json({ activated: codeData.devices.includes(deviceId) });
}
