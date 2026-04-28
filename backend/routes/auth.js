const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateJWT, optionalAuth } = require('../middleware/auth');

// 用户注册（公开访问）
router.post('/register', authController.register);

// 用户登录（公开访问）
router.post('/login', authController.login);

// 生成密钥对（公开访问，用于注册时）
router.post('/generate-keys', authController.generateKeys);

// 生成签名消息（用于 MetaMask 签名）
router.post('/generate-sign-message', authController.generateSignMessage);

// 使用签名登录（更安全的方式，不需要传输私钥）
router.post('/login-with-signature', authController.loginWithSignature);

// ==================== 以下接口需要认证 ====================

// 获取用户信息
router.get('/profile', authenticateJWT, authController.getProfile);

// 刷新 Token
router.post('/refresh-token', authenticateJWT, authController.refreshToken);

// 导出/下载用户的加密私钥（需要用户确认）
router.post('/export-keys', authenticateJWT, authController.exportKeys);

module.exports = router;
