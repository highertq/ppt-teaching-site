// ===== 付费解锁系统 JS =====

function showToast(msg) {
  const t = document.createElement('div');
  t.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);padding:12px 24px;background:#22c55e;color:#fff;border-radius:8px;font-weight:600;z-index:9999;animation:toastIn .3s ease';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// 免费场景编号
const FREE_SCENES = [1, 2, 4];

// 获取/生成设备ID
function getDeviceId() {
  let id = localStorage.getItem('device_id');
  if (!id) {
    id = 'dev-' + crypto.randomUUID();
    localStorage.setItem('device_id', id);
  }
  return id;
}

// 检查激活状态
async function checkActivation() {
  const stored = JSON.parse(localStorage.getItem('activation') || 'null');
  if (!stored || !stored.code) return false;
  try {
    const res = await fetch('/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: stored.code, deviceId: stored.deviceId })
    });
    const data = await res.json();
    if (data.activated) return true;
    localStorage.removeItem('activation');
    return false;
  } catch {
    return true; // 离线时信任本地缓存
  }
}

// 从元素id提取场景编号
function getSceneNum(el) {
  const m = (el.id || '').match(/scene-(\d+)/);
  return m ? parseInt(m[1]) : null;
}

// 创建锁定遮罩
function createLockOverlay(descText) {
  const o = document.createElement('div');
  o.className = 'locked-overlay';
  o.innerHTML = '<div class="locked-content">' +
    '<div class="locked-icon">🔒</div>' +
    '<div class="locked-title">VIP会员专享内容</div>' +
    '<div class="locked-desc">' + (descText || '解锁查看完整操作步骤和提示词模板') + '</div>' +
    '<button class="locked-unlock-btn" onclick="openUnlockModal()">✨ 立即解锁</button>' +
    '</div>';
  return o;
}

// 初始化锁定
async function initLockSystem() {
  const activated = await checkActivation();
  if (activated) return; // 已激活，不添加任何遮罩

  // 对课程页面的付费场景加锁
  document.querySelectorAll('.scene-detail').forEach(scene => {
    const num = getSceneNum(scene);
    if (num === null || FREE_SCENES.includes(num)) return;

    // 锁定操作步骤
    scene.querySelectorAll('.scene-steps').forEach(steps => {
      steps.style.position = 'relative';
      steps.appendChild(createLockOverlay());
    });

    // 锁定提示词模板
    scene.querySelectorAll('.prompt-box').forEach(box => {
      box.style.position = 'relative';
      box.appendChild(createLockOverlay());
    });
  });

  // 对提示词库页面加锁（前3条免费）
  const cards = document.querySelectorAll('.prompt-card');
  cards.forEach((card, i) => {
    if (i < 3) return;
    const body = card.querySelector('.prompt-card-body');
    if (!body) return;
    body.style.position = 'relative';
    body.appendChild(createLockOverlay('解锁查看完整提示词'));
  });
}

// 打开弹窗
function openUnlockModal() {
  document.getElementById('unlockModal').style.display = 'flex';
  document.getElementById('activateCodeInput').value = '';
  document.getElementById('activateError').style.display = 'none';
  setTimeout(() => document.getElementById('activateCodeInput').focus(), 100);
}

// 关闭弹窗
function closeUnlockModal() {
  document.getElementById('unlockModal').style.display = 'none';
}

// 提交激活
async function submitActivation() {
  const code = document.getElementById('activateCodeInput').value.trim().toUpperCase();
  const errEl = document.getElementById('activateError');
  const btn = document.getElementById('activateBtn');

  if (!code) {
    errEl.textContent = '请输入激活码';
    errEl.style.display = 'block';
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ 验证中...';

  try {
    const deviceId = getDeviceId();
    const res = await fetch('/api/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, deviceId })
    });
    const data = await res.json();

    if (data.success) {
      localStorage.setItem('activation', JSON.stringify({ code, deviceId }));
      closeUnlockModal();
      // 移除所有遮罩
      document.querySelectorAll('.locked-overlay').forEach(o => o.remove());
      // 欢迎提示
      if (data.code && data.code.price) {
        setTimeout(() => showToast(`🎉 激活成功！感谢购买 ¥${data.code.price} 会员`), 300);
      }
    } else {
      errEl.textContent = data.message || '激活失败';
      errEl.style.display = 'block';
    }
  } catch {
    errEl.textContent = '网络错误，请检查连接后重试';
    errEl.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = '🚀 立即解锁';
  }
}

// 回车提交
document.addEventListener('DOMContentLoaded', function() {
  const input = document.getElementById('activateCodeInput');
  if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') submitActivation(); });
  initLockSystem();
});
