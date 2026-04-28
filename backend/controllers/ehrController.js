const cryptoUtils = require('../utils/crypto');
const ipfsUtils = require('../utils/ipfs');
const contractUtils = require('../utils/contract');
const { getUserRSAPublicKey, getUserRSAPrivateKey } = require('./authController');

// 内存存储：访问申请（仅开发环境，生产环境应使用数据库）
const accessRequests = [];
let requestIdCounter = 0;

// 内存存储：病历版本历史（仅开发环境）
const ehrVersions = {};

// ============================================
// 创建电子病历
// ============================================
exports.createEHR = async (req, res) => {
  try {
    const { patientAddress, diagnosis, prescription, labReports } = req.body;
    const doctorAddress = req.user.address; // 从 JWT 获取医生地址
    
    // 验证参数
    if (!patientAddress || !diagnosis) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数'
      });
    }
    
    // 1. 验证医生身份（已通过 JWT 中间件）
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: '只有医生可以创建病历'
      });
    }
    
    // 2. 构造病历数据对象
    const ehrData = {
      patientAddress,
      doctorAddress,
      diagnosis,
      prescription: prescription || '',
      labReports: labReports || '',
      timestamp: Date.now(),
      version: 1,
      isLatest: true
    };
    
    // 3. 获取患者的 RSA 公钥（用于加密 AES 密钥）
    const patientRSAPublicKey = getUserRSAPublicKey(patientAddress);
    
    if (!patientRSAPublicKey) {
      return res.status(400).json({
        success: false,
        message: '患者未完成注册流程，缺少 RSA 公钥'
      });
    }
    
    // 4. 使用完整加密流程
    const encryptionResult = cryptoUtils.encryptEHRData(ehrData, patientRSAPublicKey);
    
    // 5. 将加密后的病历数据存储到 IPFS
    const ipfsHash = await ipfsUtils.addToIPFS(encryptionResult.encryptedPayload);
    
    // 6. 调用智能合约将哈希值上链
    // 注意：encryptedAESKey 是用患者 RSA 公钥加密后的 AES 密钥
    const tx = await contractUtils.createEHR(
      patientAddress,
      doctorAddress,
      ipfsHash,
      encryptionResult.dataHash, // SHA-256 哈希
      encryptionResult.encryptedAESKey // 用患者公钥加密的 AES 密钥
    );
    
    // 7. 初始化版本控制
    const recordId = tx.recordId || Date.now(); // 实际应该从交易返回
    ehrVersions[recordId] = [{
      version: 1,
      ipfsHash,
      dataHash: encryptionResult.dataHash,
      timestamp: Date.now(),
      doctorAddress,
      diagnosis: diagnosis.substring(0, 100) // 存储诊断摘要用于版本列表
    }];
    
    // 记录审计日志
    console.log(`[EHR] 医生 ${doctorAddress} 为患者 ${patientAddress} 创建了病历 #${recordId}`);
    
    res.json({
      success: true,
      message: '电子病历创建成功',
      data: {
        recordId,
        transactionHash: tx.hash,
        ipfsHash,
        dataHash: encryptionResult.dataHash,
        keccakHash: encryptionResult.keccakHash,
        version: 1
      }
    });
    
  } catch (error) {
    console.error('创建电子病历失败:', error);
    res.status(500).json({
      success: false,
      message: '创建电子病历失败',
      error: process.env.NODE_ENV === 'development' ? error.message : '服务器错误'
    });
  }
};

// ============================================
// 更新电子病历（创建新版本）
// ============================================
exports.updateEHR = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { diagnosis, prescription, labReports, updateReason } = req.body;
    const doctorAddress = req.user.address;
    
    // 1. 获取原始病历信息
    const originalEHR = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!originalEHR || !originalEHR.isActive) {
      return res.status(404).json({
        success: false,
        message: '病历不存在或已失效'
      });
    }
    
    // 2. 验证医生是否是创建者
    if (originalEHR.doctorAddress.toLowerCase() !== doctorAddress.toLowerCase()) {
      return res.status(403).json({
        success: false,
        message: '只有创建病历的医生可以更新'
      });
    }
    
    // 3. 获取患者的 RSA 公钥
    const patientRSAPublicKey = getUserRSAPublicKey(originalEHR.patientAddress);
    
    if (!patientRSAPublicKey) {
      return res.status(400).json({
        success: false,
        message: '缺少患者 RSA 公钥'
      });
    }
    
    // 4. 确定当前版本号
    const versions = ehrVersions[recordId] || [];
    const currentVersion = versions.length > 0 ? versions.length + 1 : 2;
    
    // 5. 构造新版本病历数据
    const ehrData = {
      patientAddress: originalEHR.patientAddress,
      doctorAddress,
      diagnosis: diagnosis || originalEHR.diagnosis,
      prescription: prescription || originalEHR.prescription,
      labReports: labReports || originalEHR.labReports,
      timestamp: Date.now(),
      version: currentVersion,
      isLatest: true,
      updateReason: updateReason || '更新病历',
      previousVersionHash: originalEHR.dataHash
    };
    
    // 6. 加密新版本
    const encryptionResult = cryptoUtils.encryptEHRData(ehrData, patientRSAPublicKey);
    
    // 7. 存储到 IPFS
    const ipfsHash = await ipfsUtils.addToIPFS(encryptionResult.encryptedPayload);
    
    // 8. 更新版本历史
    if (!ehrVersions[recordId]) {
      ehrVersions[recordId] = [];
    }
    ehrVersions[recordId].push({
      version: currentVersion,
      ipfsHash,
      dataHash: encryptionResult.dataHash,
      timestamp: Date.now(),
      doctorAddress,
      updateReason: updateReason || '更新病历',
      diagnosis: (diagnosis || originalEHR.diagnosis).substring(0, 100)
    });
    
    // 9. 记录更新日志
    console.log(`[EHR] 医生 ${doctorAddress} 更新了病历 #${recordId} 到版本 ${currentVersion}`);
    
    res.json({
      success: true,
      message: `病历已更新到版本 ${currentVersion}`,
      data: {
        recordId,
        version: currentVersion,
        ipfsHash,
        dataHash: encryptionResult.dataHash,
        updateReason
      }
    });
    
  } catch (error) {
    console.error('更新电子病历失败:', error);
    res.status(500).json({
      success: false,
      message: '更新电子病历失败',
      error: error.message
    });
  }
};

// ============================================
// 获取病历版本历史
// ============================================
exports.getEHRVersions = async (req, res) => {
  try {
    const { recordId } = req.params;
    const userAddress = req.user.address;
    const userRole = req.user.role;
    
    // 1. 检查用户是否有权限查看
    const ehrInfo = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!ehrInfo) {
      return res.status(404).json({
        success: false,
        message: '病历不存在'
      });
    }
    
    // 检查权限
    const isOwner = 
      ehrInfo.patientAddress.toLowerCase() === userAddress.toLowerCase() ||
      ehrInfo.doctorAddress.toLowerCase() === userAddress.toLowerCase();
    
    if (!isOwner) {
      // 检查是否有授权
      const hasAccess = await contractUtils.checkAccess(parseInt(recordId), userAddress);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: '没有权限查看该病历'
        });
      }
    }
    
    // 2. 获取版本历史
    const versions = ehrVersions[recordId] || [];
    
    res.json({
      success: true,
      data: {
        recordId,
        totalVersions: versions.length,
        versions: versions.sort((a, b) => b.version - a.version)
      }
    });
    
  } catch (error) {
    console.error('获取病历版本历史失败:', error);
    res.status(500).json({
      success: false,
      message: '获取病历版本历史失败'
    });
  }
};

// ============================================
// 获取特定版本的病历详情
// ============================================
exports.getEHRVersionDetail = async (req, res) => {
  try {
    const { recordId, versionId } = req.params;
    const userAddress = req.user.address;
    
    // 1. 检查权限
    const ehrInfo = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!ehrInfo) {
      return res.status(404).json({
        success: false,
        message: '病历不存在'
      });
    }
    
    const isOwner = 
      ehrInfo.patientAddress.toLowerCase() === userAddress.toLowerCase() ||
      ehrInfo.doctorAddress.toLowerCase() === userAddress.toLowerCase();
    
    if (!isOwner) {
      const hasAccess = await contractUtils.checkAccess(parseInt(recordId), userAddress);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: '没有权限查看该病历'
        });
      }
    }
    
    // 2. 获取版本信息
    const versions = ehrVersions[recordId] || [];
    const version = versions.find(v => v.version === parseInt(versionId));
    
    if (!version) {
      return res.status(404).json({
        success: false,
        message: '版本不存在'
      });
    }
    
    // 3. 从 IPFS 获取加密数据
    const encryptedPayload = await ipfsUtils.getFromIPFS(version.ipfsHash);
    
    // 4. 患者需要使用自己的 RSA 私钥解密
    if (ehrInfo.patientAddress.toLowerCase() === userAddress.toLowerCase()) {
      const patientRSAPrivateKey = getUserRSAPrivateKey(userAddress);
      
      if (patientRSAPrivateKey) {
        try {
          const decryptedData = cryptoUtils.decryptEHRData(
            encryptedPayload,
            ehrInfo.encryptedAESKey,
            patientRSAPrivateKey,
            version.dataHash
          );
          
          // 记录访问
          await contractUtils.recordAccess(parseInt(recordId), userAddress, `view_version_${versionId}`);
          
          return res.json({
            success: true,
            data: {
              version: version.version,
              ehrData: decryptedData,
              ipfsHash: version.ipfsHash,
              dataHash: version.dataHash,
              timestamp: version.timestamp
            }
          });
        } catch (decryptError) {
          console.warn('解密失败，可能是模拟模式:', decryptError.message);
        }
      }
    }
    
    // 开发模式下返回加密数据信息
    res.json({
      success: true,
      data: {
        version: version.version,
        ipfsHash: version.ipfsHash,
        dataHash: version.dataHash,
        timestamp: version.timestamp,
        updateReason: version.updateReason,
        encryptedDataExists: true,
        note: '需要患者 RSA 私钥才能解密'
      }
    });
    
  } catch (error) {
    console.error('获取病历版本详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取病历版本详情失败'
    });
  }
};

// ============================================
// 获取电子病历列表
// ============================================
exports.getEHRList = async (req, res) => {
  try {
    // 从 JWT 获取用户信息
    const userAddress = req.user.address;
    const userType = req.user.role; // 'patient' or 'doctor'
    
    let ehrList = [];
    
    if (userType === 'patient') {
      ehrList = await contractUtils.getPatientEHRs(userAddress);
    } else if (userType === 'doctor') {
      ehrList = await contractUtils.getDoctorEHRs(userAddress);
    } else {
      // 管理员可以查看所有病历
      ehrList = []; // 管理员接口单独实现
    }
    
    // 补充版本信息
    const ehrListWithVersions = ehrList.map(ehr => ({
      ...ehr,
      versionCount: ehrVersions[ehr.id]?.length || 1,
      latestVersion: ehrVersions[ehr.id]?.length || 1
    }));
    
    res.json({
      success: true,
      data: ehrListWithVersions
    });
  } catch (error) {
    console.error('获取电子病历列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取电子病历列表失败'
    });
  }
};

// ============================================
// 获取电子病历详情
// ============================================
exports.getEHRDetail = async (req, res) => {
  try {
    const { recordId } = req.params;
    const userAddress = req.user.address;
    
    // 1. 从智能合约获取病历基本信息
    const ehrInfo = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!ehrInfo || !ehrInfo.isActive) {
      return res.status(404).json({
        success: false,
        message: '病历不存在或已失效'
      });
    }
    
    // 2. 检查用户是否有权限访问
    const isOwner = 
      ehrInfo.patientAddress.toLowerCase() === userAddress.toLowerCase() ||
      ehrInfo.doctorAddress.toLowerCase() === userAddress.toLowerCase();
    
    let hasAccess = isOwner;
    
    if (!hasAccess) {
      hasAccess = await contractUtils.checkAccess(parseInt(recordId), userAddress);
    }
    
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: '您没有权限访问该病历'
      });
    }
    
    // 3. 从 IPFS 获取加密的病历数据
    const encryptedPayload = await ipfsUtils.getFromIPFS(ehrInfo.ipfsHash);
    
    // 4. 尝试解密（如果是患者且有 RSA 私钥）
    let decryptedData = null;
    
    if (ehrInfo.patientAddress.toLowerCase() === userAddress.toLowerCase()) {
      const patientRSAPrivateKey = getUserRSAPrivateKey(userAddress);
      
      if (patientRSAPrivateKey) {
        try {
          decryptedData = cryptoUtils.decryptEHRData(
            encryptedPayload,
            ehrInfo.encryptedAESKey,
            patientRSAPrivateKey,
            ehrInfo.dataHash
          );
        } catch (decryptError) {
          console.warn('解密失败:', decryptError.message);
        }
      }
    }
    
    // 5. 记录访问日志到区块链
    await contractUtils.recordAccess(
      parseInt(recordId),
      userAddress,
      'view'
    );
    
    // 6. 获取版本信息
    const versions = ehrVersions[recordId] || [];
    
    res.json({
      success: true,
      data: decryptedData,
      ehrInfo: {
        ...ehrInfo,
        versionCount: versions.length || 1
      },
      encryptionInfo: {
        ipfsHash: ehrInfo.ipfsHash,
        dataHash: ehrInfo.dataHash,
        encryptedAESKey: ehrInfo.encryptedAESKey,
        encryptionMethod: 'RSA-OAEP + AES-256-CBC',
        decrypted: !!decryptedData
      }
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

// ============================================
// 检查访问权限
// ============================================
exports.checkAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const userAddress = req.user.address;
    
    const ehrInfo = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!ehrInfo) {
      return res.status(404).json({
        success: false,
        message: '病历不存在'
      });
    }
    
    const isOwner = 
      ehrInfo.patientAddress.toLowerCase() === userAddress.toLowerCase() ||
      ehrInfo.doctorAddress.toLowerCase() === userAddress.toLowerCase();
    
    const hasPermission = await contractUtils.checkAccess(parseInt(recordId), userAddress);
    
    res.json({
      success: true,
      data: {
        hasAccess: isOwner || hasPermission,
        isOwner,
        hasPermission,
        recordId
      }
    });
    
  } catch (error) {
    console.error('检查访问权限失败:', error);
    res.status(500).json({
      success: false,
      message: '检查访问权限失败'
    });
  }
};

// ============================================
// 申请访问电子病历
// ============================================
exports.requestAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { reason, validDays = 7 } = req.body;
    const doctorAddress = req.user.address;
    
    // 验证医生角色
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: '只有医生可以申请访问病历'
      });
    }
    
    // 1. 获取病历信息
    const ehrInfo = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!ehrInfo || !ehrInfo.isActive) {
      return res.status(404).json({
        success: false,
        message: '病历不存在或已失效'
      });
    }
    
    // 2. 检查是否是创建者（无需申请）
    if (ehrInfo.doctorAddress.toLowerCase() === doctorAddress.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: '您是该病历的创建者，无需申请访问'
      });
    }
    
    // 3. 检查是否已有待处理的申请
    const existingRequest = accessRequests.find(
      r => r.recordId === parseInt(recordId) && 
           r.doctorAddress.toLowerCase() === doctorAddress.toLowerCase() &&
           r.status === 'pending'
    );
    
    if (existingRequest) {
      return res.status(400).json({
        success: false,
        message: '您已有待处理的访问申请',
        requestId: existingRequest.id
      });
    }
    
    // 4. 创建访问申请
    const requestId = ++requestIdCounter;
    const accessRequest = {
      id: requestId,
      recordId: parseInt(recordId),
      doctorAddress,
      patientAddress: ehrInfo.patientAddress,
      reason: reason || '需要查看患者病历',
      validDays,
      status: 'pending',
      createdAt: Date.now(),
      processedAt: null,
      processedBy: null,
      validUntil: null
    };
    
    accessRequests.push(accessRequest);
    
    // 5. 记录到智能合约（如果有）
    await contractUtils.requestAccess(parseInt(recordId), doctorAddress, reason);
    
    console.log(`[Access] 医生 ${doctorAddress} 申请访问病历 #${recordId}，申请ID: ${requestId}`);
    
    res.json({
      success: true,
      message: '访问申请已提交，等待患者批准',
      data: {
        requestId,
        recordId: parseInt(recordId),
        patientAddress: ehrInfo.patientAddress,
        status: 'pending',
        createdAt: accessRequest.createdAt
      }
    });
    
  } catch (error) {
    console.error('提交访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '提交访问申请失败'
    });
  }
};

// ============================================
// 批准访问申请
// ============================================
exports.approveAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { doctorAddress, validDays = 7 } = req.body;
    const patientAddress = req.user.address; // 从签名验证获取
    
    // 1. 验证患者身份（已通过签名中间件）
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: '只有患者可以批准访问申请'
      });
    }
    
    // 2. 查找待处理的申请
    const request = accessRequests.find(
      r => r.recordId === parseInt(recordId) &&
           r.doctorAddress.toLowerCase() === doctorAddress.toLowerCase() &&
           r.status === 'pending'
    );
    
    if (!request) {
      return res.status(404).json({
        success: false,
        message: '未找到待处理的访问申请'
      });
    }
    
    // 3. 更新申请状态
    request.status = 'approved';
    request.processedAt = Date.now();
    request.processedBy = patientAddress;
    request.validUntil = Date.now() + validDays * 24 * 60 * 60 * 1000;
    
    // 4. 计算有效期（秒级时间戳）
    const validUntilTimestamp = Math.floor(request.validUntil / 1000);
    
    // 5. 调用智能合约批准
    const tx = await contractUtils.approveAccess(
      parseInt(recordId),
      doctorAddress,
      patientAddress,
      validUntilTimestamp
    );
    
    console.log(`[Access] 患者 ${patientAddress} 批准了医生 ${doctorAddress} 对病历 #${recordId} 的访问申请`);
    
    res.json({
      success: true,
      message: '访问申请已批准',
      data: {
        requestId: request.id,
        recordId: parseInt(recordId),
        doctorAddress,
        validUntil: request.validUntil,
        transactionHash: tx.hash
      }
    });
    
  } catch (error) {
    console.error('批准访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '批准访问申请失败'
    });
  }
};

// ============================================
// 拒绝访问申请
// ============================================
exports.rejectAccess = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { doctorAddress, reason } = req.body;
    const patientAddress = req.user.address;
    
    // 1. 验证患者身份
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: '只有患者可以拒绝访问申请'
      });
    }
    
    // 2. 查找待处理的申请
    const request = accessRequests.find(
      r => r.recordId === parseInt(recordId) &&
           r.doctorAddress.toLowerCase() === doctorAddress.toLowerCase() &&
           r.status === 'pending'
    );
    
    if (!request) {
      return res.status(404).json({
        success: false,
        message: '未找到待处理的访问申请'
      });
    }
    
    // 3. 更新申请状态
    request.status = 'rejected';
    request.processedAt = Date.now();
    request.processedBy = patientAddress;
    request.rejectReason = reason || '患者拒绝授权';
    
    // 4. 调用智能合约拒绝
    const tx = await contractUtils.rejectAccess(
      parseInt(recordId),
      doctorAddress,
      patientAddress,
      reason || '患者拒绝授权'
    );
    
    console.log(`[Access] 患者 ${patientAddress} 拒绝了医生 ${doctorAddress} 对病历 #${recordId} 的访问申请`);
    
    res.json({
      success: true,
      message: '访问申请已拒绝',
      data: {
        requestId: request.id,
        recordId: parseInt(recordId),
        doctorAddress,
        rejectReason: reason,
        transactionHash: tx.hash
      }
    });
    
  } catch (error) {
    console.error('拒绝访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '拒绝访问申请失败'
    });
  }
};

// 导出访问申请供其他控制器使用
module.exports.accessRequests = accessRequests;
module.exports.requestIdCounter = () => requestIdCounter;
