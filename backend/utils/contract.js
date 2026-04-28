const { ethers } = require('ethers');
require('dotenv').config();

// 智能合约 ABI（需要从编译后的合约获取，这里使用占位符）
const EHRContractABI = [
  "function createEHR(address patient, address doctor, string memory ipfsHash, string memory dataHash, string memory encryptedAESKey) public returns (uint256)",
  "function getEHRInfo(uint256 recordId) public view returns (tuple(address patient, address doctor, string ipfsHash, string dataHash, string encryptedAESKey, uint256 timestamp, bool isActive))",
  "function getPatientEHRs(address patient) public view returns (uint256[])",
  "function getDoctorEHRs(address doctor) public view returns (uint256[])",
  "function requestAccess(uint256 recordId, address doctor, string memory reason) public",
  "function approveAccess(uint256 recordId, address doctor, address patient, uint256 validUntil) public",
  "function rejectAccess(uint256 recordId, address doctor, address patient, string memory reason) public",
  "function checkAccess(uint256 recordId, address user) public view returns (bool)",
  "function recordAccess(uint256 recordId, address user, string memory action) public",
  "function registerUser(address userAddress, string memory name, string memory role) public",
  "function getUserInfo(address userAddress) public view returns (tuple(string name, string role, bool isRegistered, uint256 registeredAt))",
  "function getAuditLogs(uint256 page, uint256 limit) public view returns (tuple[])",
  "function getRecordAccessLogs(uint256 recordId, uint256 page, uint256 limit) public view returns (tuple[])",
  "function getDoctorAccessHistory(address doctor, uint256 page, uint256 limit) public view returns (tuple[])",
  "function getPatientAccessHistory(address patient, uint256 page, uint256 limit) public view returns (tuple[])"
];

// 模拟数据存储（用于开发测试，实际应用中应该与真实智能合约交互）
const mockData = {
  users: {},
  ehrs: [],
  accessRequests: [],
  auditLogs: [],
  accessPermissions: {}
};

// 初始化以太坊提供者和合约实例
let provider = null;
let signer = null;
let contract = null;

// 初始化合约连接
function initContract() {
  if (contract) {
    return contract;
  }
  
  const rpcUrl = process.env.ETHEREUM_RPC_URL || 'http://localhost:8545';
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  const contractAddress = process.env.EHR_CONTRACT_ADDRESS;
  
  // 检查是否使用模拟模式
  if (process.env.USE_MOCK_CONTRACT === 'true' || !contractAddress) {
    console.warn('使用模拟合约实现（仅用于开发测试）');
    return null;
  }
  
  try {
    // 创建提供者
    provider = new ethers.JsonRpcProvider(rpcUrl);
    
    // 创建签名者
    if (privateKey) {
      signer = new ethers.Wallet(privateKey, provider);
    } else {
      signer = provider.getSigner();
    }
    
    // 创建合约实例
    contract = new ethers.Contract(
      contractAddress,
      EHRContractABI,
      signer
    );
    
    return contract;
  } catch (error) {
    console.error('初始化合约失败:', error);
    console.warn('使用模拟合约实现');
    return null;
  }
}

// 创建电子病历
async function createEHR(patientAddress, doctorAddress, ipfsHash, dataHash, encryptedAESKey) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    // 与真实智能合约交互
    const tx = await contractInstance.createEHR(
      patientAddress,
      doctorAddress,
      ipfsHash,
      dataHash,
      encryptedAESKey
    );
    await tx.wait();
    return tx;
  } else {
    // 模拟实现
    const recordId = mockData.ehrs.length;
    const ehr = {
      id: recordId,
      patientAddress,
      doctorAddress,
      ipfsHash,
      dataHash,
      encryptedAESKey,
      timestamp: Date.now(),
      isActive: true
    };
    mockData.ehrs.push(ehr);
    
    // 添加到患者和医生的病历列表
    if (!mockData.users[patientAddress]) {
      mockData.users[patientAddress] = { ehrList: [], accessHistory: [] };
    }
    if (!mockData.users[doctorAddress]) {
      mockData.users[doctorAddress] = { ehrList: [], accessHistory: [] };
    }
    mockData.users[patientAddress].ehrList.push(recordId);
    mockData.users[doctorAddress].ehrList.push(recordId);
    
    // 记录审计日志
    mockData.auditLogs.push({
      recordId,
      user: doctorAddress,
      action: 'create',
      timestamp: Date.now()
    });
    
    return { hash: `mock_tx_${Date.now()}` };
  }
}

// 获取病历信息
async function getEHRInfo(recordId) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getEHRInfo(recordId);
  } else {
    // 模拟实现
    if (recordId < 0 || recordId >= mockData.ehrs.length) {
      throw new Error('病历不存在');
    }
    return mockData.ehrs[recordId];
  }
}

// 获取患者的病历列表
async function getPatientEHRs(patientAddress) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getPatientEHRs(patientAddress);
  } else {
    // 模拟实现
    if (!mockData.users[patientAddress]) {
      return [];
    }
    return mockData.users[patientAddress].ehrList.map(id => mockData.ehrs[id]);
  }
}

// 获取医生的病历列表
async function getDoctorEHRs(doctorAddress) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getDoctorEHRs(doctorAddress);
  } else {
    // 模拟实现
    if (!mockData.users[doctorAddress]) {
      return [];
    }
    return mockData.users[doctorAddress].ehrList.map(id => mockData.ehrs[id]);
  }
}

// 申请访问
async function requestAccess(recordId, doctorAddress, reason) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    const tx = await contractInstance.requestAccess(recordId, doctorAddress, reason);
    await tx.wait();
    return tx;
  } else {
    // 模拟实现
    mockData.accessRequests.push({
      recordId,
      doctorAddress,
      reason,
      status: 'pending',
      timestamp: Date.now()
    });
    
    // 记录审计日志
    mockData.auditLogs.push({
      recordId,
      user: doctorAddress,
      action: 'request_access',
      timestamp: Date.now()
    });
    
    return { hash: `mock_tx_${Date.now()}` };
  }
}

// 批准访问
async function approveAccess(recordId, doctorAddress, patientAddress, validUntil) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    const tx = await contractInstance.approveAccess(recordId, doctorAddress, patientAddress, validUntil);
    await tx.wait();
    return tx;
  } else {
    // 模拟实现
    const permissionKey = `${recordId}_${doctorAddress}`;
    mockData.accessPermissions[permissionKey] = {
      recordId,
      doctorAddress,
      patientAddress,
      validUntil,
      grantedAt: Date.now()
    };
    
    // 更新访问申请状态
    const request = mockData.accessRequests.find(
      r => r.recordId === recordId && r.doctorAddress === doctorAddress
    );
    if (request) {
      request.status = 'approved';
    }
    
    // 记录审计日志
    mockData.auditLogs.push({
      recordId,
      user: patientAddress,
      action: 'approve_access',
      targetUser: doctorAddress,
      timestamp: Date.now()
    });
    
    return { hash: `mock_tx_${Date.now()}` };
  }
}

// 拒绝访问
async function rejectAccess(recordId, doctorAddress, patientAddress, reason) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    const tx = await contractInstance.rejectAccess(recordId, doctorAddress, patientAddress, reason);
    await tx.wait();
    return tx;
  } else {
    // 模拟实现
    // 更新访问申请状态
    const request = mockData.accessRequests.find(
      r => r.recordId === recordId && r.doctorAddress === doctorAddress
    );
    if (request) {
      request.status = 'rejected';
      request.rejectReason = reason;
    }
    
    // 记录审计日志
    mockData.auditLogs.push({
      recordId,
      user: patientAddress,
      action: 'reject_access',
      targetUser: doctorAddress,
      reason,
      timestamp: Date.now()
    });
    
    return { hash: `mock_tx_${Date.now()}` };
  }
}

// 检查访问权限
async function checkAccess(recordId, userAddress) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.checkAccess(recordId, userAddress);
  } else {
    // 模拟实现
    // 患者和创建病历的医生始终有权限
    if (recordId < 0 || recordId >= mockData.ehrs.length) {
      return false;
    }
    
    const ehr = mockData.ehrs[recordId];
    if (ehr.patientAddress === userAddress || ehr.doctorAddress === userAddress) {
      return true;
    }
    
    // 检查是否有授权
    const permissionKey = `${recordId}_${userAddress}`;
    const permission = mockData.accessPermissions[permissionKey];
    
    if (permission) {
      // 检查是否过期
      return Date.now() < permission.validUntil * 1000;
    }
    
    return false;
  }
}

// 记录访问
async function recordAccess(recordId, userAddress, action) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    const tx = await contractInstance.recordAccess(recordId, userAddress, action);
    await tx.wait();
    return tx;
  } else {
    // 模拟实现
    mockData.auditLogs.push({
      recordId,
      user: userAddress,
      action,
      timestamp: Date.now()
    });
    
    // 添加到用户的访问历史
    if (!mockData.users[userAddress]) {
      mockData.users[userAddress] = { ehrList: [], accessHistory: [] };
    }
    mockData.users[userAddress].accessHistory.push({
      recordId,
      action,
      timestamp: Date.now()
    });
    
    return { hash: `mock_tx_${Date.now()}` };
  }
}

// 注册用户
async function registerUser(userAddress, name, role) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    const tx = await contractInstance.registerUser(userAddress, name, role);
    await tx.wait();
    return tx;
  } else {
    // 模拟实现
    mockData.users[userAddress] = {
      name,
      role,
      isRegistered: true,
      registeredAt: Date.now(),
      ehrList: [],
      accessHistory: []
    };
    
    // 记录审计日志
    mockData.auditLogs.push({
      user: userAddress,
      action: 'register',
      role,
      timestamp: Date.now()
    });
    
    return { hash: `mock_tx_${Date.now()}` };
  }
}

// 获取用户信息
async function getUserInfo(userAddress) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getUserInfo(userAddress);
  } else {
    // 模拟实现
    if (!mockData.users[userAddress]) {
      return {
        name: '',
        role: '',
        isRegistered: false,
        registeredAt: 0
      };
    }
    return {
      name: mockData.users[userAddress].name,
      role: mockData.users[userAddress].role,
      isRegistered: mockData.users[userAddress].isRegistered,
      registeredAt: mockData.users[userAddress].registeredAt
    };
  }
}

// 获取审计日志
async function getAuditLogs(options) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getAuditLogs(options.page, options.limit);
  } else {
    // 模拟实现
    let logs = [...mockData.auditLogs];
    
    // 过滤
    if (options.userAddress) {
      logs = logs.filter(log => log.user === options.userAddress);
    }
    if (options.actionType) {
      logs = logs.filter(log => log.action === options.actionType);
    }
    if (options.startDate) {
      logs = logs.filter(log => log.timestamp >= parseInt(options.startDate));
    }
    if (options.endDate) {
      logs = logs.filter(log => log.timestamp <= parseInt(options.endDate));
    }
    
    // 排序（最新的在前）
    logs.sort((a, b) => b.timestamp - a.timestamp);
    
    // 分页
    const start = (options.page - 1) * options.limit;
    const end = start + options.limit;
    
    return {
      total: logs.length,
      page: options.page,
      limit: options.limit,
      data: logs.slice(start, end)
    };
  }
}

// 获取病历的访问记录
async function getRecordAccessLogs(recordId, page, limit) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getRecordAccessLogs(recordId, page, limit);
  } else {
    // 模拟实现
    let logs = mockData.auditLogs.filter(log => log.recordId === recordId);
    
    // 排序（最新的在前）
    logs.sort((a, b) => b.timestamp - a.timestamp);
    
    // 分页
    const start = (page - 1) * limit;
    const end = start + limit;
    
    return {
      total: logs.length,
      page,
      limit,
      data: logs.slice(start, end)
    };
  }
}

// 获取医生的访问历史
async function getDoctorAccessHistory(doctor, page, limit) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getDoctorAccessHistory(doctor, page, limit);
  } else {
    // 模拟实现
    if (!mockData.users[doctor]) {
      return {
        total: 0,
        page,
        limit,
        data: []
      };
    }
    
    let history = [...mockData.users[doctor].accessHistory];
    
    // 排序（最新的在前）
    history.sort((a, b) => b.timestamp - a.timestamp);
    
    // 分页
    const start = (page - 1) * limit;
    const end = start + limit;
    
    return {
      total: history.length,
      page,
      limit,
      data: history.slice(start, end)
    };
  }
}

// 获取患者的访问历史（谁访问了患者的病历）
async function getPatientAccessHistory(patient, page, limit) {
  const contractInstance = initContract();
  
  if (contractInstance) {
    return await contractInstance.getPatientAccessHistory(patient, page, limit);
  } else {
    // 模拟实现
    // 获取患者的所有病历 ID
    const patientEHRs = mockData.users[patient]?.ehrList || [];
    
    // 获取所有涉及这些病历的审计日志
    let logs = mockData.auditLogs.filter(log => 
      patientEHRs.includes(log.recordId)
    );
    
    // 排序（最新的在前）
    logs.sort((a, b) => b.timestamp - a.timestamp);
    
    // 分页
    const start = (page - 1) * limit;
    const end = start + limit;
    
    return {
      total: logs.length,
      page,
      limit,
      data: logs.slice(start, end)
    };
  }
}

module.exports = {
  initContract,
  createEHR,
  getEHRInfo,
  getPatientEHRs,
  getDoctorEHRs,
  requestAccess,
  approveAccess,
  rejectAccess,
  checkAccess,
  recordAccess,
  registerUser,
  getUserInfo,
  getAuditLogs,
  getRecordAccessLogs,
  getDoctorAccessHistory,
  getPatientAccessHistory
};
