import { kv } from '@vercel/kv';
import crypto from 'crypto';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function generateCode() {
  const bytes = crypto.randomBytes(6);
  let code = 'TEACH-';
  for (let i = 0; i < 6; i++) code += CHARS[bytes[i] % CHARS.length];
  return code;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ success: false, message: 'Method not allowed' });

  const { password, count: countStr, price: priceStr, note } = req.query;
  if (password !== ADMIN_PASSWORD) return res.status(403).json({ success: false, message: '密码错误' });

  const count = Math.min(Math.max(parseInt(countStr) || 1, 1), 100);
  const price = parseInt(priceStr) || 99;
  const newCodes = [];

  for (let i = 0; i < count; i++) {
    let code;
    let attempts = 0;
    do {
      code = generateCode();
      attempts++;
    } while ((await kv.get(`codes:${code}`)) && attempts < 10);

    const entry = {
      code, created: new Date().toISOString(), devices: [],
      active: true, price, note: note || ''
    };
    await kv.set(`codes:${code}`, entry);
    await kv.sadd('codes:list', code);
    newCodes.push(entry);
  }

  await updateStats();
  return res.json({ success: true, codes: newCodes });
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
