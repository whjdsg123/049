const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

// 检查必要的环境变量
const requiredEnvVars = ['JWT_SECRET'];
const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0 && process.env.NODE_ENV !== 'development') {
  console.warn(`⚠️  警告: 缺少必要的环境变量: ${missingEnvVars.join(', ')}`);
  console.warn('⚠️  在生产环境中必须配置这些变量');
}

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// 请求日志中间件（开发环境）
if (process.env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// Routes
const ehrRoutes = require('./routes/ehr');
const authRoutes = require('./routes/auth');
const auditRoutes = require('./routes/audit');
const adminRoutes = require('./routes/admin');
const accessRequestRoutes = require('./routes/accessRequests');

app.use('/api/auth', authRoutes);
app.use('/api/ehr', ehrRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/access-requests', accessRequestRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    mockMode: process.env.USE_MOCK_CONTRACT === 'true'
  });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API 端点不存在'
  });
});

// 全局错误处理
app.use((error, req, res, next) => {
  console.error('服务器错误:', error);
  
  if (error.name === 'UnauthorizedError') {
    return res.status(401).json({
      success: false,
      message: '未授权访问'
    });
  }
  
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'development' 
      ? error.message 
      : '服务器内部错误'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`🚀 区块链电子病历系统后端服务`);
  console.log(`========================================`);
  console.log(`📍 服务地址: http://localhost:${PORT}`);
  console.log(`🔧 环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 模拟模式: ${process.env.USE_MOCK_CONTRACT === 'true' ? '已启用' : '已禁用'}`);
  console.log(`========================================\n`);
});

module.exports = app;
