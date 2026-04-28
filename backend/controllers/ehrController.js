const cryptoUtils = require('../utils/crypto');
const ipfsUtils = require('../utils/ipfs');
const contractUtils = require('../utils/contract');
const { ethers } = require('ethers');

// 创建电子病历
exports.createEHR = async (req, res) => {
  try {
    const { patientAddress, doctorAddress, diagnosis, prescription, labReports } = req.body;
    
    // 1. 生成 AES 密钥用于加密病历数据
    const aesKey = cryptoUtils.generateAESKey();
    
    // 2. 构造病历数据对象
    const ehrData = {
      patientAddress,
      doctorAddress,
      diagnosis,
      prescription,
      labReports,
      timestamp: Date.now()
    };
    
    // 3. 使用 AES 加密病历数据
    const encryptedEHR = cryptoUtils.encryptWithAES(
      JSON.stringify(ehrData),
      aesKey
    );
    
    // 4. 将加密后的病历数据存储到 IPFS
    const ipfsHash = await ipfsUtils.addToIPFS(encryptedEHR);
    
    // 5. 计算加密数据的哈希值（用于上链）
    const dataHash = cryptoUtils.hashData(encryptedEHR);
    
    // 6. 用患者公钥加密 AES 密钥（只有患者可以解密获取密钥）
    // 注意：这里需要患者的公钥，实际应用中应该从患者的区块链账户或其他安全存储中获取
    // 简化处理，我们将 AES 密钥用患者的地址作为派生密钥来加密（实际应用中应该使用非对称加密）
    const encryptedAESKey = cryptoUtils.encryptWithAES(
      aesKey,
      patientAddress // 简化处理，实际应用中应该使用患者公钥
    );
    
    // 7. 调用智能合约将哈希值上链
    const tx = await contractUtils.createEHR(
      patientAddress,
      doctorAddress,
      ipfsHash,
      dataHash,
      encryptedAESKey
    );
    
    res.json({
      success: true,
      message: '电子病历创建成功',
      transactionHash: tx.hash,
      ipfsHash,
      dataHash
    });
  } catch (error) {
    console.error('创建电子病历失败:', error);
    res.status(500).json({
      success: false,
      message: '创建电子病历失败',
      error: error.message
    });
  }
};

// 获取电子病历列表
exports.getEHRList = async (req, res) => {
  try {
    const { userAddress, userType } = req.query; // userType: 'patient' or 'doctor'
    
    let ehrList = [];
    
    if (userType === 'patient') {
      // 患者获取自己的病历列表
      ehrList = await contractUtils.getPatientEHRs(userAddress);
    } else if (userType === 'doctor') {
      // 医生获取自己创建的病历列表
      ehrList = await contractUtils.getDoctorEHRs(userAddress);
    }
    
    res.json({
      success: true,
      data: ehrList
    });
  } catch (error) {
    console.error('获取电子病历列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取电子病历列表失败',
      error: error.message
    });
  }
};

// 获取电子病历详情
exports.getEHRDetail = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { userAddress } = req.query;
    
    // 1. 从智能合约获取病历基本信息
    const ehrInfo = await contractUtils.getEHRInfo(recordId);
    
    // 2. 检查用户是否有权限访问
    const hasAccess = await contractUtils.checkAccess(
      recordId,
      userAddress
    );
    
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: '您没有权限访问该病历'
      });
    }
    
    // 3. 从 IPFS 获取加密的病历数据
    const encryptedEHR = await ipfsUtils.getFromIPFS(ehrInfo.ipfsHash);
    
    // 4. 解密 AES 密钥（使用患者的私钥，简化处理）
    const aesKey = cryptoUtils.decryptWithAES(
      ehrInfo.encryptedAESKey,
      ehrInfo.patientAddress // 简化处理，实际应用中应该使用患者私钥
    );
    
    // 5. 使用 AES 密钥解密病历数据
    const decryptedEHR = cryptoUtils.decryptWithAES(
      encryptedEHR,
      aesKey
    );
    
    // 6. 验证数据完整性（比较哈希值）
    const dataHash = cryptoUtils.hashData(encryptedEHR);
    if (dataHash !== ehrInfo.dataHash) {
      return res.status(400).json({
        success: false,
        message: '数据完整性验证失败，数据可能已被篡改'
      });
    }
    
    // 7. 记录访问日志到区块链
    await contractUtils.recordAccess(
      recordId,
      userAddress,
      'view'
    );
    
    res.json({
      success: true,
      data: JSON.parse(decryptedEHR),
      ehrInfo
    });
  } catch (error) {
    console.error('获取电子病历详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取电子病历详情失败',
      error: error.message
    });
  }
};

// 申请访问电子病历
exports.requestAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { doctorAddress, reason } = req.body;
    
    // 调用智能合约创建访问申请
    const tx = await contractUtils.requestAccess(
      recordId,
      doctorAddress,
      reason
    );
    
    res.json({
      success: true,
      message: '访问申请已提交',
      transactionHash: tx.hash
    });
  } catch (error) {
    console.error('提交访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '提交访问申请失败',
      error: error.message
    });
  }
};

// 批准访问申请
exports.approveAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { doctorAddress, patientAddress, validUntil } = req.body;
    
    // 调用智能合约批准访问
    const tx = await contractUtils.approveAccess(
      recordId,
      doctorAddress,
      patientAddress,
      validUntil || Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 // 默认 7 天有效期
    );
    
    res.json({
      success: true,
      message: '访问申请已批准',
      transactionHash: tx.hash
    });
  } catch (error) {
    console.error('批准访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '批准访问申请失败',
      error: error.message
    });
  }
};

// 拒绝访问申请
exports.rejectAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { doctorAddress, patientAddress, reason } = req.body;
    
    // 调用智能合约拒绝访问
    const tx = await contractUtils.rejectAccess(
      recordId,
      doctorAddress,
      patientAddress,
      reason
    );
    
    res.json({
      success: true,
      message: '访问申请已拒绝',
      transactionHash: tx.hash
    });
  } catch (error) {
    console.error('拒绝访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '拒绝访问申请失败',
      error: error.message
    });
  }
};
