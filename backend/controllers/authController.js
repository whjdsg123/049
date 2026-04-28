const cryptoUtils = require('../utils/crypto');
const contractUtils = require('../utils/contract');
const { generateSignMessage } = require('../middleware/auth');

// 内存存储（仅用于开发，生产环境应使用数据库）
// 存储用户的 RSA 公钥（用于加密 AES 密钥）
const userRSAKeys = {};

// 用户注册
exports.register = async (req, res) => {
  try {
    const { name, email, role, ethAddress, existingEthPrivateKey } = req.body;
    
    // 验证角色
    if (!['patient', 'doctor', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: '无效的角色类型'
      });
    }
    
    // 1. 生成以太坊密钥对（或使用用户提供的）
    let ethKeyPair;
    if (existingEthPrivateKey) {
      ethKeyPair = cryptoUtils.recoverKeyPair(existingEthPrivateKey);
    } else {
      ethKeyPair = cryptoUtils.generateEthereumKeyPair();
    }
    
    // 2. 生成 RSA 密钥对（用于加密 AES 密钥）
    const rsaKeyPair = cryptoUtils.generateRSAKeyPair();
    
    // 3. 存储用户的 RSA 公钥（用于后续加密 AES 密钥）
    const userAddress = ethAddress || ethKeyPair.address;
    userRSAKeys[userAddress] = {
      publicKey: rsaKeyPair.publicKey,
      privateKey: rsaKeyPair.privateKey, // 注意：生产环境中私钥应该加密存储或由用户自己保管
      createdAt: Date.now()
    };
    
    // 4. 注册用户到智能合约
    const tx = await contractUtils.registerUser(
      userAddress,
      name,
      role
    );
    
    // 5. 生成 JWT Token（用于后续 API 认证）
    const token = cryptoUtils.generateToken({
      address: userAddress,
      role: role,
      name: name
    });
    
    res.json({
      success: true,
      message: '注册成功',
      data: {
        // 以太坊相关
        ethAddress: userAddress,
        ethPublicKey: ethKeyPair.publicKey,
        ethPrivateKey: ethKeyPair.privateKey, // 仅返回一次，用户需自行保存
        
        // RSA 密钥对（用于加密 AES 密钥）
        rsaPublicKey: rsaKeyPair.publicKey,
        rsaPrivateKey: rsaKeyPair.privateKey, // 仅返回一次，用户需自行保存
        
        // 用户信息
        name,
        email,
        role,
        
        // JWT Token
        token,
        transactionHash: tx.hash
      }
    });
    
    console.log(`[安全提示] 用户 ${name} (${userAddress}) 注册成功`);
    console.log(`[安全提示] RSA 密钥对已生成，私钥已返回给用户`);
    
  } catch (error) {
    console.error('用户注册失败:', error);
    res.status(500).json({
      success: false,
      message: '用户注册失败',
      error: process.env.NODE_ENV === 'development' ? error.message : '服务器错误'
    });
  }
};

// 用户登录（传统方式 - 不推荐，私钥会在网络传输）
exports.login = async (req, res) => {
  try {
    const { address, privateKey } = req.body;
    
    // 验证地址格式
    if (!cryptoUtils.isValidAddress(address)) {
      return res.status(400).json({
        success: false,
        message: '无效的以太坊地址'
      });
    }
    
    // 安全警告
    console.warn(`[安全警告] 用户 ${address} 使用私钥登录（明文传输）`);
    
    // 从智能合约获取用户信息
    const userInfo = await contractUtils.getUserInfo(address);
    
    if (!userInfo.isRegistered) {
      return res.status(404).json({
        success: false,
        message: '用户未注册'
      });
    }
    
    // 验证私钥是否匹配地址
    const isValid = cryptoUtils.verifyPrivateKey(address, privateKey);
    
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: '私钥验证失败'
      });
    }
    
    // 生成 JWT Token
    const token = cryptoUtils.generateToken({
      address,
      role: userInfo.role,
      name: userInfo.name
    });
    
    // 检查是否有 RSA 公钥
    const hasRSAKey = !!userRSAKeys[address];
    
    res.json({
      success: true,
      message: '登录成功',
      data: {
        token,
        userInfo: {
          ...userInfo,
          address,
          hasRSAKey
        }
      }
    });
    
  } catch (error) {
    console.error('用户登录失败:', error);
    res.status(500).json({
      success: false,
      message: '用户登录失败',
      error: process.env.NODE_ENV === 'development' ? error.message : '服务器错误'
    });
  }
};

// 生成签名消息（用于 MetaMask 签名登录）
exports.generateSignMessage = (req, res) => {
  try {
    const { address, action } = req.body;
    
    if (!address) {
      return res.status(400).json({
        success: false,
        message: '请提供用户地址'
      });
    }
    
    // 生成签名消息
    const signData = generateSignMessage({
      address,
      action: action || 'login',
      purpose: 'EHR System Authentication'
    });
    
    res.json({
      success: true,
      data: {
        message: signData.message,
        rawMessage: signData.rawMessage,
        timestamp: signData.timestamp
      }
    });
    
  } catch (error) {
    console.error('生成签名消息失败:', error);
    res.status(500).json({
      success: false,
      message: '生成签名消息失败'
    });
  }
};

// 使用签名登录（更安全，私钥不在网络传输）
exports.loginWithSignature = async (req, res) => {
  try {
    const { address, signature, message } = req.body;
    
    // 验证参数
    if (!address || !signature || !message) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数'
      });
    }
    
    // 验证签名
    const isValid = cryptoUtils.verifySignature(message, signature, address);
    
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: '签名验证失败'
      });
    }
    
    // 解析消息内容
    let messageData;
    try {
      messageData = JSON.parse(message);
    } catch (e) {
      // 消息可能不是 JSON
      messageData = { raw: message };
    }
    
    // 检查时间戳（防止重放攻击）
    if (messageData.timestamp) {
      const timestampAge = Date.now() - messageData.timestamp;
      // 签名消息有效期：5 分钟
      if (timestampAge > 5 * 60 * 1000) {
        return res.status(401).json({
          success: false,
          message: '签名已过期，请重新签名'
        });
      }
    }
    
    // 从智能合约获取用户信息
    const userInfo = await contractUtils.getUserInfo(address);
    
    if (!userInfo.isRegistered) {
      return res.status(404).json({
        success: false,
        message: '用户未注册'
      });
    }
    
    // 生成 JWT Token
    const token = cryptoUtils.generateToken({
      address,
      role: userInfo.role,
      name: userInfo.name,
      authMethod: 'signature'
    });
    
    console.log(`[安全] 用户 ${address} 使用签名方式登录成功`);
    
    // 检查是否有 RSA 公钥
    const hasRSAKey = !!userRSAKeys[address];
    
    res.json({
      success: true,
      message: '登录成功',
      data: {
        token,
        userInfo: {
          ...userInfo,
          address,
          hasRSAKey
        },
        authMethod: 'signature'
      }
    });
    
  } catch (error) {
    console.error('签名登录失败:', error);
    res.status(500).json({
      success: false,
      message: '登录失败',
      error: process.env.NODE_ENV === 'development' ? error.message : '服务器错误'
    });
  }
};

// 获取用户信息
exports.getProfile = async (req, res) => {
  try {
    // 从 JWT 获取用户地址（已通过中间件验证）
    const address = req.user.address;
    
    // 从智能合约获取用户信息
    const userInfo = await contractUtils.getUserInfo(address);
    
    if (!userInfo.isRegistered) {
      return res.status(404).json({
        success: false,
        message: '用户未注册'
      });
    }
    
    // 检查是否有 RSA 公钥
    const hasRSAKey = !!userRSAKeys[address];
    
    res.json({
      success: true,
      data: {
        ...userInfo,
        address,
        hasRSAKey
      }
    });
    
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户信息失败'
    });
  }
};

// 刷新 Token
exports.refreshToken = async (req, res) => {
  try {
    const address = req.user.address;
    
    // 从智能合约获取最新用户信息
    const userInfo = await contractUtils.getUserInfo(address);
    
    // 生成新的 Token
    const newToken = cryptoUtils.generateToken({
      address,
      role: userInfo.role,
      name: userInfo.name
    });
    
    res.json({
      success: true,
      data: {
        token: newToken,
        userInfo: {
          ...userInfo,
          address
        }
      }
    });
    
  } catch (error) {
    console.error('刷新 Token 失败:', error);
    res.status(500).json({
      success: false,
      message: '刷新 Token 失败'
    });
  }
};

// 生成密钥对
exports.generateKeys = async (req, res) => {
  try {
    const { existingPrivateKey } = req.body;
    
    // 1. 生成以太坊密钥对
    let ethKeyPair;
    if (existingPrivateKey) {
      ethKeyPair = cryptoUtils.recoverKeyPair(existingPrivateKey);
    } else {
      ethKeyPair = cryptoUtils.generateEthereumKeyPair();
    }
    
    // 2. 生成 RSA 密钥对
    const rsaKeyPair = cryptoUtils.generateRSAKeyPair();
    
    res.json({
      success: true,
      data: {
        ethAddress: ethKeyPair.address,
        ethPublicKey: ethKeyPair.publicKey,
        ethPrivateKey: ethKeyPair.privateKey,
        
        rsaPublicKey: rsaKeyPair.publicKey,
        rsaPrivateKey: rsaKeyPair.privateKey
      }
    });
    
  } catch (error) {
    console.error('生成密钥对失败:', error);
    res.status(500).json({
      success: false,
      message: '生成密钥对失败'
    });
  }
};

// 导出用户密钥（加密后）
exports.exportKeys = async (req, res) => {
  try {
    const address = req.user.address;
    const { exportPassword } = req.body;
    
    if (!exportPassword) {
      return res.status(400).json({
        success: false,
        message: '请提供导出密码用于加密私钥'
      });
    }
    
    // 检查是否有存储的 RSA 密钥
    const rsaKeys = userRSAKeys[address];
    
    if (!rsaKeys) {
      return res.status(404).json({
        success: false,
        message: '未找到用户密钥'
      });
    }
    
    // 使用密码加密私钥
    const encryptedRSAPrivateKey = cryptoUtils.encryptWithAES(
      rsaKeys.privateKey,
      cryptoUtils.hashData(exportPassword + address)
    );
    
    res.json({
      success: true,
      data: {
        address,
        rsaPublicKey: rsaKeys.publicKey,
        encryptedRSAPrivateKey: encryptedRSAPrivateKey,
        exportedAt: new Date().toISOString(),
        securityNote: '请使用相同的导出密码解密私钥'
      }
    });
    
  } catch (error) {
    console.error('导出密钥失败:', error);
    res.status(500).json({
      success: false,
      message: '导出密钥失败'
    });
  }
};

// 辅助函数：获取用户的 RSA 公钥
function getUserRSAPublicKey(address) {
  return userRSAKeys[address]?.publicKey;
}

// 辅助函数：获取用户的 RSA 私钥（仅用于解密）
function getUserRSAPrivateKey(address) {
  return userRSAKeys[address]?.privateKey;
}

// 导出辅助函数供其他控制器使用
module.exports.getUserRSAPublicKey = getUserRSAPublicKey;
module.exports.getUserRSAPrivateKey = getUserRSAPrivateKey;
module.exports.userRSAKeys = userRSAKeys;
