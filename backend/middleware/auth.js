const cryptoUtils = require('../utils/crypto');

/**
 * JWT 认证中间件
 * 用于保护需要认证的 API 端点
 */
function authenticateJWT(req, res, next) {
  // 从 Authorization header 获取 token
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: '未提供认证凭证，请先登录'
    });
  }
  
  const token = authHeader.split(' ')[1];
  
  try {
    // 验证 token
    const payload = cryptoUtils.verifyToken(token);
    
    if (!payload) {
      return res.status(401).json({
        success: false,
        message: 'Token 无效或已过期'
      });
    }
    
    // 将用户信息添加到请求对象
    req.user = {
      address: payload.address,
      role: payload.role,
      name: payload.name
    };
    
    next();
  } catch (error) {
    console.error('JWT 认证失败:', error);
    return res.status(401).json({
      success: false,
      message: '认证失败'
    });
  }
}

/**
 * 角色权限中间件
 * 用于限制特定角色才能访问的端点
 * @param {...string} roles - 允许的角色列表
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: '未登录'
      });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `权限不足，需要以下角色之一: ${roles.join(', ')}`
      });
    }
    
    next();
  };
}

/**
 * 可选的 JWT 认证中间件
 * 用于不需要强制认证但可以获取用户信息的端点
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    
    try {
      const payload = cryptoUtils.verifyToken(token);
      if (payload) {
        req.user = {
          address: payload.address,
          role: payload.role,
          name: payload.name
        };
      }
    } catch (error) {
      // 忽略错误，继续执行
    }
  }
  
  next();
}

/**
 * 验证签名中间件
 * 用于需要用户签名确认的关键操作（如授权访问）
 * 前端使用 MetaMask 或私钥签名消息
 */
function verifySignature(req, res, next) {
  const { message, signature, address } = req.body;
  
  if (!message || !signature || !address) {
    return res.status(400).json({
      success: false,
      message: '缺少签名参数'
    });
  }
  
  try {
    const isValid = cryptoUtils.verifySignature(message, signature, address);
    
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: '签名验证失败'
      });
    }
    
    // 签名有效，将签名者地址添加到请求
    req.signerAddress = address;
    next();
  } catch (error) {
    console.error('签名验证失败:', error);
    return res.status(401).json({
      success: false,
      message: '签名验证过程出错'
    });
  }
}

/**
 * 验证消息签名生成函数（用于发送给前端签名）
 * @param {Object} data - 要签名的数据
 * @returns {string} 格式化的签名消息
 */
function generateSignMessage(data) {
  const timestamp = Date.now();
  const message = JSON.stringify({
    ...data,
    timestamp,
    nonce: Math.random().toString(36).substring(7)
  });
  
  return {
    message,
    timestamp,
    rawMessage: `EHR System Signature: ${message}`
  };
}

module.exports = {
  authenticateJWT,
  requireRole,
  optionalAuth,
  verifySignature,
  generateSignMessage
};
