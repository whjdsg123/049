const cryptoUtils = require('../utils/crypto');
const contractUtils = require('../utils/contract');

// 用户注册
exports.register = async (req, res) => {
  try {
    const { name, email, role, ethAddress } = req.body;
    
    // 验证角色
    if (!['patient', 'doctor', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: '无效的角色类型'
      });
    }
    
    // 生成密钥对
    const { privateKey, publicKey, address } = cryptoUtils.generateKeyPair();
    
    // 注册用户到智能合约
    const tx = await contractUtils.registerUser(
      ethAddress || address,
      name,
      role
    );
    
    res.json({
      success: true,
      message: '注册成功',
      data: {
        address: ethAddress || address,
        publicKey,
        privateKey: privateKey, // 注意：实际应用中私钥不应该返回给前端，应该由用户自己保管
        name,
        email,
        role,
        transactionHash: tx.hash
      }
    });
  } catch (error) {
    console.error('用户注册失败:', error);
    res.status(500).json({
      success: false,
      message: '用户注册失败',
      error: error.message
    });
  }
};

// 用户登录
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
    
    // 从智能合约获取用户信息
    const userInfo = await contractUtils.getUserInfo(address);
    
    if (!userInfo.isRegistered) {
      return res.status(404).json({
        success: false,
        message: '用户未注册'
      });
    }
    
    // 验证私钥是否匹配地址（简化处理）
    const isValid = cryptoUtils.verifyPrivateKey(address, privateKey);
    
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: '私钥验证失败'
      });
    }
    
    // 生成 JWT Token（简化处理，实际应用中应该使用标准的 JWT）
    const token = cryptoUtils.generateToken({
      address,
      role: userInfo.role,
      name: userInfo.name
    });
    
    res.json({
      success: true,
      message: '登录成功',
      data: {
        token,
        userInfo
      }
    });
  } catch (error) {
    console.error('用户登录失败:', error);
    res.status(500).json({
      success: false,
      message: '用户登录失败',
      error: error.message
    });
  }
};

// 获取用户信息
exports.getProfile = async (req, res) => {
  try {
    const { address } = req.query;
    
    // 从智能合约获取用户信息
    const userInfo = await contractUtils.getUserInfo(address);
    
    if (!userInfo.isRegistered) {
      return res.status(404).json({
        success: false,
        message: '用户未注册'
      });
    }
    
    res.json({
      success: true,
      data: userInfo
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户信息失败',
      error: error.message
    });
  }
};

// 生成密钥对
exports.generateKeys = async (req, res) => {
  try {
    const { existingPrivateKey } = req.body;
    
    let keyPair;
    
    if (existingPrivateKey) {
      // 从现有私钥恢复密钥对
      keyPair = cryptoUtils.recoverKeyPair(existingPrivateKey);
    } else {
      // 生成新的密钥对
      keyPair = cryptoUtils.generateKeyPair();
    }
    
    res.json({
      success: true,
      data: {
        privateKey: keyPair.privateKey,
        publicKey: keyPair.publicKey,
        address: keyPair.address
      }
    });
  } catch (error) {
    console.error('生成密钥对失败:', error);
    res.status(500).json({
      success: false,
      message: '生成密钥对失败',
      error: error.message
    });
  }
};
