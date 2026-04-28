const CryptoJS = require('crypto-js');
const { ethers } = require('ethers');

// 生成 AES 密钥
function generateAESKey() {
  // 生成 256 位 (32 字节) 的随机密钥
  return CryptoJS.lib.WordArray.random(32).toString();
}

// 使用 AES 加密数据
function encryptWithAES(data, key) {
  const encrypted = CryptoJS.AES.encrypt(data, key);
  return encrypted.toString();
}

// 使用 AES 解密数据
function decryptWithAES(encryptedData, key) {
  const decrypted = CryptoJS.AES.decrypt(encryptedData, key);
  return decrypted.toString(CryptoJS.enc.Utf8);
}

// 计算数据的 SHA-256 哈希值
function hashData(data) {
  return CryptoJS.SHA256(data).toString();
}

// 生成以太坊密钥对
function generateKeyPair() {
  const wallet = ethers.Wallet.createRandom();
  return {
    privateKey: wallet.privateKey,
    publicKey: wallet.publicKey,
    address: wallet.address
  };
}

// 从私钥恢复密钥对
function recoverKeyPair(privateKey) {
  const wallet = new ethers.Wallet(privateKey);
  return {
    privateKey: wallet.privateKey,
    publicKey: wallet.publicKey,
    address: wallet.address
  };
}

// 验证以太坊地址格式
function isValidAddress(address) {
  return ethers.isAddress(address);
}

// 验证私钥是否匹配地址
function verifyPrivateKey(address, privateKey) {
  try {
    const wallet = new ethers.Wallet(privateKey);
    return wallet.address.toLowerCase() === address.toLowerCase();
  } catch (error) {
    return false;
  }
}

// 生成 JWT Token（简化实现）
function generateToken(payload) {
  // 实际应用中应该使用标准的 JWT 库
  // 这里使用简单的 Base64 编码作为示例
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payloadStr = Buffer.from(JSON.stringify({
    ...payload,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 // 24 小时过期
  })).toString('base64');
  
  // 实际应用中需要签名，这里简化处理
  const signature = 'mock_signature';
  
  return `${header}.${payloadStr}.${signature}`;
}

// 使用公钥加密数据（非对称加密）
function encryptWithPublicKey(data, publicKey) {
  // 实际应用中应该使用 RSA 或 ECIES 等非对称加密算法
  // 这里使用简化的方式，将数据用公钥的哈希作为密钥进行 AES 加密
  const key = hashData(publicKey);
  return encryptWithAES(data, key);
}

// 使用私钥解密数据（非对称加密）
function decryptWithPrivateKey(encryptedData, privateKey) {
  // 实际应用中应该使用 RSA 或 ECIES 等非对称加密算法
  // 这里使用简化的方式，将私钥的哈希作为密钥进行 AES 解密
  const key = hashData(privateKey);
  return decryptWithAES(encryptedData, key);
}

// 签名数据
function signData(data, privateKey) {
  const wallet = new ethers.Wallet(privateKey);
  const messageHash = hashData(data);
  return wallet.signMessage(messageHash);
}

// 验证签名
function verifySignature(data, signature, address) {
  const messageHash = hashData(data);
  const recoveredAddress = ethers.verifyMessage(messageHash, signature);
  return recoveredAddress.toLowerCase() === address.toLowerCase();
}

module.exports = {
  generateAESKey,
  encryptWithAES,
  decryptWithAES,
  hashData,
  generateKeyPair,
  recoverKeyPair,
  isValidAddress,
  verifyPrivateKey,
  generateToken,
  encryptWithPublicKey,
  decryptWithPrivateKey,
  signData,
  verifySignature
};
