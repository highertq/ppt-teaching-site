#!/bin/bash
cd "$(dirname "$0")"
echo "🚀 启动 AI赋能教学大师课 网站..."
echo "📍 项目路径: $(pwd)"
echo "🌐 访问地址: http://localhost:3000"
echo "🛠️ 管理后台: http://localhost:3000/admin.html"
node server.js
