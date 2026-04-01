# AI赋能教学大师课

AI赋能教学的付费课程网站，支持激活码授权、设备绑定管理。

## 功能特性

- 🔑 激活码授权系统（支持多设备绑定，最多5台）
- 🛠️ 管理后台（生成激活码、查看统计、作废管理）
- 📊 收入统计（按价格分组、今日收入等）
- 🎨 深蓝+金色主题UI
- ☁️ 支持Vercel一键部署

## 部署到 Vercel

### 步骤1：创建项目

将代码推送到 GitHub 仓库。

### 步骤2：Vercel 导入

1. 登录 [vercel.com](https://vercel.com)
2. 点击 "Add New Project"
3. 导入你的 GitHub 仓库
4. Framework Preset 选择 "Other"
5. 点击 Deploy

### 步骤3：配置 Vercel KV

1. 在 Vercel 项目页面，进入 **Settings** → **Storage**
2. 点击 **Create Database** → 选择 **KV**
3. 创建完成后，Vercel 会自动将环境变量注入到项目中
4. 环境变量包括：
   - `KV_REST_API_URL`
   - `KV_REST_API_TOKEN`
   - `KV_REST_API_READ_ONLY_TOKEN`

> 💡 KV 的环境变量会自动注入，无需手动配置

### 步骤4：设置管理密码（可选）

1. 在 **Settings** → **Environment Variables**
2. 添加变量 `ADMIN_PASSWORD`，值为你的管理密码
3. 默认密码：`admin888`

### 步骤5：重新部署

完成配置后，Vercel 会自动重新部署。部署完成后访问：
- 网站：`https://your-domain.vercel.app`
- 管理后台：`https://your-domain.vercel.app/admin.html`

## 本地开发

```bash
# 安装依赖
npm install

# 启动本地服务器（默认使用本地JSON存储）
node server.js

# 如果要使用 Vercel KV 本地开发
# 先创建 .env.local 文件，填入 KV 环境变量
# 然后启动：
node server.js
```

本地开发时，如果没有配置 KV 环境变量，数据存储在 `data/codes.json`。

## 项目结构

```
├── api/                    # Vercel Serverless 函数
│   ├── activate.js         # 激活码验证和设备绑定
│   ├── verify.js           # 验证设备激活状态
│   └── admin/
│       ├── generate.js     # 生成激活码
│       ├── codes.js        # 查看所有激活码
│       └── revoke.js       # 作废激活码
├── css/style.css           # 样式
├── js/
│   ├── unlock.js           # 解锁系统
│   └── main.js             # 主逻辑
├── admin.html              # 管理后台
├── index.html              # 首页
├── server.js               # 本地开发服务器（支持KV和JSON双模式）
├── vercel.json             # Vercel 部署配置
├── package.json            # 依赖
└── .env.example            # 环境变量示例
```

## 管理后台使用说明

1. 访问 `/admin.html`
2. 输入管理密码登录（默认 `admin888`）
3. **生成激活码**：设置数量、单价、备注，点击生成
4. **管理激活码**：查看列表，支持搜索过滤，可作废激活码
5. **统计面板**：查看总收入、今日收入、价格分布等

## API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/activate` | POST | 激活码激活 `{code, deviceId}` |
| `/api/verify` | POST | 验证激活 `{code, deviceId}` |
| `/api/admin/generate` | GET | 生成激活码 `?password=&count=&price=&note=` |
| `/api/admin/codes` | GET | 查看所有码 `?password=` |
| `/api/admin/revoke` | POST | 作废激活码 `{password, code}` |

## Vercel KV 数据结构

```
codes:{CODE}  → 激活码详情 JSON
codes:list    → 所有激活码的 Set 集合
codes:stats   → 统计数据 JSON
```
