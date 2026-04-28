const CryptoJS = require('crypto-js');
const { ethers } = require('ethers');
const crypto = require('crypto');

// ============================================
// RSA 非对称加密模块（用于加密 AES 密钥）
// ============================================

/**
 * 生成 RSA 密钥对
 * @returns {Object} 包含 privateKey 和 publicKey 的对象
 */
function generateRSAKeyPair() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem'
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem'
    }
  });
  
  return {
    privateKey,
    publicKey
  };
}

/**
 * 使用 RSA 公钥加密数据
 * @param {string} data - 要加密的数据（通常是 AES 密钥）
 * @param {string} publicKey - RSA 公钥 (PEM 格式)
 * @returns {string} Base64 编码的加密数据
 */
function encryptWithPublicKey(data, publicKey) {
  try {
    // RSA 加密有长度限制，通常用于加密对称密钥
    const buffer = Buffer.from(data, 'utf8');
    const encrypted = crypto.publicEncrypt(
      {
        key: publicKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256'
      },
      buffer
    );
    return encrypted.toString('base64');
  } catch (error) {
    console.error('RSA 公钥加密失败:', error);
    throw error;
  }
}

/**
 * 使用 RSA 私钥解密数据
 * @param {string} encryptedData - Base64 编码的加密数据
 * @param {string} privateKey - RSA 私钥 (PEM 格式)
 * @returns {string} 解密后的数据
 */
function decryptWithPrivateKey(encryptedData, privateKey) {
  try {
    const buffer = Buffer.from(encryptedData, 'base64');
    const decrypted = crypto.privateDecrypt(
      {
        key: privateKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256'
      },
      buffer
    );
    return decrypted.toString('utf8');
  } catch (error) {
    console.error('RSA 私钥解密失败:', error);
    throw error;
  }
}

// ============================================
// AES 对称加密模块（用于加密病历内容）
// ============================================

/**
 * 生成 AES 密钥（256位）
 * @returns {string} 随机生成的 AES 密钥（Base64 编码）
 */
function generateAESKey() {
  // 生成 32 字节 (256位) 的随机密钥
  const key = crypto.randomBytes(32);
  return key.toString('base64');
}

/**
 * 使用 AES-256-CBC 加密数据
 * @param {string} data - 要加密的明文数据
 * @param {string} key - AES 密钥（Base64 编码）
 * @returns {Object} 包含 iv 和 encryptedData 的对象
 */
function encryptWithAES(data, key) {
  try {
    // 生成随机 IV (16字节)
    const iv = crypto.randomBytes(16);
    
    // 从 Base64 解码密钥
    const keyBuffer = Buffer.from(key, 'base64');
    
    // 创建加密器
    const cipher = crypto.createCipheriv('aes-256-cbc', keyBuffer, iv);
    
    // 加密数据
    let encrypted = cipher.update(data, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    
    // 返回 IV 和加密数据（IV 需要存储以便解密）
    return JSON.stringify({
      iv: iv.toString('base64'),
      encryptedData: encrypted
    });
  } catch (error) {
    console.error('AES 加密失败:', error);
    throw error;
  }
}

/**
 * 使用 AES-256-CBC 解密数据
 * @param {string} encryptedPayload - JSON 字符串，包含 iv 和 encryptedData
 * @param {string} key - AES 密钥（Base64 编码）
 * @returns {string} 解密后的明文
 */
function decryptWithAES(encryptedPayload, key) {
  try {
    const payload = JSON.parse(encryptedPayload);
    const iv = Buffer.from(payload.iv, 'base64');
    const encryptedData = payload.encryptedData;
    const keyBuffer = Buffer.from(key, 'base64');
    
    // 创建解密器
    const decipher = crypto.createDecipheriv('aes-256-cbc', keyBuffer, iv);
    
    // 解密数据
    let decrypted = decipher.update(encryptedData, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('AES 解密失败:', error);
    throw error;
  }
}

// ============================================
// 哈希函数
// ============================================

/**
 * 计算数据的 SHA-256 哈希值
 * @param {string} data - 要计算哈希的数据
 * @returns {string} 十六进制哈希值
 */
function hashData(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * 计算文件/数据的 Keccak256 哈希（以太坊标准）
 * @param {string} data - 要计算哈希的数据
 * @returns {string} 十六进制哈希值（带 0x 前缀）
 */
function keccak256(data) {
  return ethers.keccak256(ethers.toUtf8Bytes(data));
}

// ============================================
// 以太坊密钥和签名
// ============================================

/**
 * 生成以太坊密钥对
 * @returns {Object} 包含 privateKey、publicKey、address 的对象
 */
function generateEthereumKeyPair() {
  const wallet = ethers.Wallet.createRandom();
  return {
    privateKey: wallet.privateKey,
    publicKey: wallet.publicKey,
    address: wallet.address
  };
}

/**
 * 从私钥恢复以太坊密钥对
 * @param {string} privateKey - 以太坊私钥
 * @returns {Object} 包含 privateKey、publicKey、address 的对象
 */
function recoverKeyPair(privateKey) {
  const wallet = new ethers.Wallet(privateKey);
  return {
    privateKey: wallet.privateKey,
    publicKey: wallet.publicKey,
    address: wallet.address
  };
}

/**
 * 验证以太坊地址格式
 * @param {string} address - 以太坊地址
 * @returns {boolean} 是否有效
 */
function isValidAddress(address) {
  return ethers.isAddress(address);
}

/**
 * 验证私钥是否匹配地址
 * @param {string} address - 以太坊地址
 * @param {string} privateKey - 私钥
 * @returns {boolean} 是否匹配
 */
function verifyPrivateKey(address, privateKey) {
  try {
    const wallet = new ethers.Wallet(privateKey);
    return wallet.address.toLowerCase() === address.toLowerCase();
  } catch (error) {
    return false;
  }
}

// ============================================
// 签名和验证
// ============================================

/**
 * 使用以太坊私钥签名消息
 * @param {string} message - 要签名的消息
 * @param {string} privateKey - 私钥
 * @returns {string} 签名
 */
function signMessage(message, privateKey) {
  const wallet = new ethers.Wallet(privateKey);
  return wallet.signMessage(message);
}

/**
 * 验证签名
 * @param {string} message - 原始消息
 * @param {string} signature - 签名
 * @param {string} address - 签名者地址
 * @returns {boolean} 验证结果
 */
function verifySignature(message, signature, address) {
  const recoveredAddress = ethers.verifyMessage(message, signature);
  return recoveredAddress.toLowerCase() === address.toLowerCase();
}

// ============================================
// JWT Token（简化实现，实际应用应使用标准库）
// ============================================

/**
 * 生成 JWT Token
 * @param {Object} payload - Token 载荷
 * @param {string} secret - 签名密钥
 * @param {number} expiresIn - 过期时间（秒）
 * @returns {string} JWT Token
 */
function generateToken(payload, secret = process.env.JWT_SECRET || 'default-secret-change-me', expiresIn = 24 * 60 * 60) {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };
  
  const now = Math.floor(Date.now() / 1000);
  const tokenPayload = {
    ...payload,
    iat: now,
    exp: now + expiresIn
  };
  
  // Base64 编码
  const encodeBase64 = (obj) => {
    return Buffer.from(JSON.stringify(obj)).toString('base64url');
  };
  
  const headerB64 = encodeBase64(header);
  const payloadB64 = encodeBase64(tokenPayload);
  
  // 签名（实际应用中应使用标准 HMAC）
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  
  return `${headerB64}.${payloadB64}.${signature}`;
}

/**
 * 验证 JWT Token
 * @param {string} token - JWT Token
 * @param {string} secret - 签名密钥
 * @returns {Object|null} 验证通过返回载荷，否则返回 null
 */
function verifyToken(token, secret = process.env.JWT_SECRET || 'default-secret-change-me') {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    
    const [headerB64, payloadB64, signature] = parts;
    
    // 验证签名
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');
    
    if (signature !== expectedSignature) {
      return null;
    }
    
    // 解码载荷
    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    );
    
    // 检查过期
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return null;
    }
    
    return payload;
  } catch (error) {
    console.error('Token 验证失败:', error);
    return null;
  }
}

// ============================================
// 完整的加密流程（病历场景）
// ============================================

/**
 * 加密病历数据的完整流程
 * 1. 生成随机 AES 密钥
 * 2. 使用 AES 加密病历内容
 * 3. 使用患者 RSA 公钥加密 AES 密钥
 * 4. 计算加密数据的哈希（用于上链）
 * 
 * @param {Object} ehrData - 病历数据对象
 * @param {string} patientPublicKey - 患者的 RSA 公钥 (PEM 格式)
 * @returns {Object} 包含加密数据和密钥信息的对象
 */
function encryptEHRData(ehrData, patientPublicKey) {
  // 1. 生成 AES 密钥
  const aesKey = generateAESKey();
  
  // 2. AES 加密病历内容
  const ehrJson = JSON.stringify(ehrData);
  const encryptedPayload = encryptWithAES(ehrJson, aesKey);
  
  // 3. 使用患者公钥加密 AES 密钥
  const encryptedAESKey = encryptWithPublicKey(aesKey, patientPublicKey);
  
  // 4. 计算哈希值（用于上链验证）
  const dataHash = hashData(encryptedPayload);
  const keccakHash = keccak256(encryptedPayload);
  
  return {
    encryptedPayload,      // 加密后的病历内容（包含 IV）
    encryptedAESKey,       // 用患者公钥加密后的 AES 密钥
    dataHash,              // SHA-256 哈希
    keccakHash,            // Keccak256 哈希（以太坊标准）
    aesKeyPlaintext: aesKey  // 原始 AES 密钥（仅供测试，实际不应该返回！）
  };
}

/**
 * 解密病历数据的完整流程
 * 1. 使用患者私钥解密 AES 密钥
 * 2. 使用 AES 密钥解密病历内容
 * 3. 验证数据完整性（比较哈希）
 * 
 * @param {string} encryptedPayload - 加密后的病历内容
 * @param {string} encryptedAESKey - 加密后的 AES 密钥
 * @param {string} patientPrivateKey - 患者的 RSA 私钥 (PEM 格式)
 * @param {string} expectedHash - 预期的哈希值（用于验证）
 * @returns {Object} 解密后的病历数据对象
 */
function decryptEHRData(encryptedPayload, encryptedAESKey, patientPrivateKey, expectedHash = null) {
  // 1. 验证数据完整性（如果提供了哈希）
  if (expectedHash) {
    const actualHash = hashData(encryptedPayload);
    if (actualHash !== expectedHash) {
      throw new Error('数据完整性验证失败：数据可能已被篡改');
    }
  }
  
  // 2. 使用患者私钥解密 AES 密钥
  const aesKey = decryptWithPrivateKey(encryptedAESKey, patientPrivateKey);
  
  // 3. 使用 AES 密钥解密病历内容
  const decryptedJson = decryptWithAES(encryptedPayload, aesKey);
  
  // 4. 解析为对象
  return JSON.parse(decryptedJson);
}

module.exports = {
  // RSA 非对称加密
  generateRSAKeyPair,
  encryptWithPublicKey,
  decryptWithPrivateKey,
  
  // AES 对称加密
  generateAESKey,
  encryptWithAES,
  decryptWithAES,
  
  // 哈希函数
  hashData,
  keccak256,
  
  // 以太坊密钥
  generateEthereumKeyPair,
  generateKeyPair: generateEthereumKeyPair,  // 别名兼容
  recoverKeyPair,
  isValidAddress,
  verifyPrivateKey,
  
  // 签名
  signMessage,
  verifySignature,
  
  // JWT
  generateToken,
  verifyToken,
  
  // 完整加密流程
  encryptEHRData,
  decryptEHRData
};
