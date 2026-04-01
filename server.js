const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin888';
const DATA_FILE = path.join(__dirname, 'data', 'codes.json');
const MAX_DEVICES = 5;
const USE_KV = !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);

// ===== KV Client (minimal) =====
let kvClient = null;
if (USE_KV) {
  try {
    const { kv } = require('@vercel/kv');
    kvClient = kv;
    console.log('✅ Vercel KV 已连接');
  } catch {
    console.log('⚠️ @vercel/kv 未安装，回退到本地 JSON');
  }
}

// ===== 本地 JSON 存储 =====
function loadCodes() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch { return { codes: [] }; }
}
function saveCodes(data) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// ===== 统一存储接口 =====
const storage = {
  async getCode(key) {
    if (kvClient) {
      const r = await kvClient.get(`codes:${key}`);
      return r ? JSON.parse(typeof r === 'string' ? r : JSON.stringify(r)) : null;
    }
    return loadCodes().codes.find(c => c.code === key) || null;
  },
  async saveCode(codeData) {
    if (kvClient) {
      await kvClient.set(`codes:${codeData.code}`, codeData);
      await kvClient.sadd('codes:list', codeData.code);
    } else {
      const data = loadCodes();
      const idx = data.codes.findIndex(c => c.code === codeData.code);
      if (idx >= 0) data.codes[idx] = codeData;
      else data.codes.push(codeData);
      saveCodes(data);
    }
  },
  async listCodes() {
    if (kvClient) {
      const keys = await kvClient.smembers('codes:list');
      const codes = [];
      for (const k of keys) {
        const r = await kvClient.get(`codes:${k}`);
        if (r) codes.push(typeof r === 'string' ? JSON.parse(r) : r);
      }
      return codes;
    }
    return loadCodes().codes;
  },
  async codeExists(key) {
    if (kvClient) return !!(await kvClient.get(`codes:${key}`));
    return loadCodes().codes.some(c => c.code === key);
  }
};

// ===== 生成激活码 =====
function generateCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = crypto.randomBytes(6);
  let code = 'TEACH-';
  for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
  return code;
}

// ===== HTTP 工具 =====
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => { try { resolve(JSON.parse(body)); } catch { resolve({}); } });
    req.on('error', reject);
  });
}
function sendJSON(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}
function parseURL(req) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  return { pathname: url.pathname, query: Object.fromEntries(url.searchParams) };
}

// ===== MIME =====
const MIME = { '.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'application/javascript;charset=utf-8','.json':'application/json;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.webp':'image/webp' };

// ===== Server =====
const server = http.createServer(async (req, res) => {
  const { pathname, query } = parseURL(req);

  // --- API: 激活 ---
  if (pathname === '/api/activate' && req.method === 'POST') {
    const { code, deviceId } = await parseBody(req);
    if (!code || !deviceId) return sendJSON(res, { success: false, message: '缺少激活码或设备ID' }, 400);
    const found = await storage.getCode(code.toUpperCase());
    if (!found || !found.active) return sendJSON(res, { success: false, message: '激活码无效或已被作废' });
    if (found.devices.length >= MAX_DEVICES && !found.devices.includes(deviceId))
      return sendJSON(res, { success: false, message: `已达设备上限${MAX_DEVICES}台，请联系客服` });
    if (!found.devices.includes(deviceId)) { found.devices.push(deviceId); await storage.saveCode(found); }
    return sendJSON(res, { success: true, message: '激活成功！', code: found });
  }

  // --- API: 验证 ---
  if (pathname === '/api/verify' && req.method === 'POST') {
    const { code, deviceId } = await parseBody(req);
    if (!code || !deviceId) return sendJSON(res, { activated: false });
    const found = await storage.getCode(code.toUpperCase());
    return sendJSON(res, { activated: !!(found && found.active && found.devices.includes(deviceId)) });
  }

  // --- API: 生成激活码 ---
  if (pathname === '/api/admin/generate' && req.method === 'GET') {
    if (query.password !== ADMIN_PASSWORD) return sendJSON(res, { success: false, message: '密码错误' }, 403);
    const count = Math.min(Math.max(parseInt(query.count) || 1, 1), 100);
    const price = parseInt(query.price) || 99;
    const note = query.note || '';
    const newCodes = [];
    for (let i = 0; i < count; i++) {
      let code; let att = 0;
      do { code = generateCode(); att++; } while ((await storage.codeExists(code)) && att < 10);
      const entry = { code, created: new Date().toISOString(), devices: [], active: true, price, note };
      await storage.saveCode(entry);
      newCodes.push(entry);
    }
    return sendJSON(res, { success: true, codes: newCodes });
  }

  // --- API: 查看所有 ---
  if (pathname === '/api/admin/codes' && req.method === 'GET') {
    if (query.password !== ADMIN_PASSWORD) return sendJSON(res, { success: false, message: '密码错误' }, 403);
    const codes = await storage.listCodes();
    codes.sort((a, b) => new Date(b.created) - new Date(a.created));
    const summary = {
      total: codes.length,
      used: codes.filter(c => c.devices.length > 0).length,
      unused: codes.filter(c => c.devices.length === 0).length,
      revoked: codes.filter(c => !c.active).length,
      revenue: codes.filter(c => c.devices.length > 0).reduce((s, c) => s + (c.price || 0), 0),
    };
    return sendJSON(res, { success: true, summary, codes });
  }

  // --- API: 作废 ---
  if (pathname === '/api/admin/revoke' && req.method === 'POST') {
    const body = await parseBody(req);
    if (body.password !== ADMIN_PASSWORD) return sendJSON(res, { success: false, message: '密码错误' }, 403);
    if (!body.code) return sendJSON(res, { success: false, message: '缺少激活码' }, 400);
    const found = await storage.getCode(body.code.toUpperCase());
    if (!found) return sendJSON(res, { success: false, message: '激活码不存在' });
    found.active = false;
    await storage.saveCode(found);
    return sendJSON(res, { success: true, message: `已作废激活码 ${body.code}` });
  }

  // --- 静态文件 ---
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(__dirname, filePath);
  const realPath = path.resolve(filePath);
  if (!realPath.startsWith(path.resolve(__dirname))) { res.writeHead(403); res.end('Forbidden'); return; }
  const ext = path.extname(realPath).toLowerCase();
  fs.readFile(realPath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<h1>404</h1>'); return; }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`🚀 AI赋能教学大师课 网站已启动！`);
  console.log(`🌐 访问地址: http://localhost:${PORT}`);
  console.log(`🛠️ 管理后台: http://localhost:${PORT}/admin.html`);
  console.log(`📦 存储模式: ${USE_KV ? 'Vercel KV' : '本地 JSON'}`);
});
