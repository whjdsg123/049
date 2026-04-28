const contractUtils = require('../utils/contract');
const { accessRequests } = require('./ehrController');

// ============================================
// 获取收到的访问申请（患者查看）
// ============================================
exports.getReceivedRequests = async (req, res) => {
  try {
    const patientAddress = req.user.address;
    const { status = 'all' } = req.query;
    
    // 1. 验证患者角色
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: '只有患者可以查看收到的申请'
      });
    }
    
    // 2. 过滤申请
    let filteredRequests = accessRequests.filter(
      r => r.patientAddress.toLowerCase() === patientAddress.toLowerCase()
    );
    
    // 3. 根据状态过滤
    if (status !== 'all') {
      filteredRequests = filteredRequests.filter(r => r.status === status);
    }
    
    // 4. 按时间排序（最新的在前）
    filteredRequests.sort((a, b) => b.createdAt - a.createdAt);
    
    res.json({
      success: true,
      data: {
        total: filteredRequests.length,
        requests: filteredRequests
      }
    });
    
  } catch (error) {
    console.error('获取收到的申请失败:', error);
    res.status(500).json({
      success: false,
      message: '获取访问申请失败'
    });
  }
};

// ============================================
// 获取发出的访问申请（医生查看）
// ============================================
exports.getSentRequests = async (req, res) => {
  try {
    const doctorAddress = req.user.address;
    const { status = 'all' } = req.query;
    
    // 1. 验证医生角色
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: '只有医生可以查看发出的申请'
      });
    }
    
    // 2. 过滤申请
    let filteredRequests = accessRequests.filter(
      r => r.doctorAddress.toLowerCase() === doctorAddress.toLowerCase()
    );
    
    // 3. 根据状态过滤
    if (status !== 'all') {
      filteredRequests = filteredRequests.filter(r => r.status === status);
    }
    
    // 4. 按时间排序
    filteredRequests.sort((a, b) => b.createdAt - a.createdAt);
    
    res.json({
      success: true,
      data: {
        total: filteredRequests.length,
        requests: filteredRequests
      }
    });
    
  } catch (error) {
    console.error('获取发出的申请失败:', error);
    res.status(500).json({
      success: false,
      message: '获取访问申请失败'
    });
  }
};

// ============================================
// 获取单个申请详情
// ============================================
exports.getRequestDetail = async (req, res) => {
  try {
    const { requestId } = req.params;
    const userAddress = req.user.address;
    
    // 1. 查找申请
    const request = accessRequests.find(r => r.id === parseInt(requestId));
    
    if (!request) {
      return res.status(404).json({
        success: false,
        message: '申请不存在'
      });
    }
    
    // 2. 验证权限（只能查看自己相关的申请）
    const isRelated = 
      request.patientAddress.toLowerCase() === userAddress.toLowerCase() ||
      request.doctorAddress.toLowerCase() === userAddress.toLowerCase();
    
    if (!isRelated) {
      return res.status(403).json({
        success: false,
        message: '您没有权限查看此申请'
      });
    }
    
    // 3. 获取病历信息
    let ehrInfo = null;
    try {
      ehrInfo = await contractUtils.getEHRInfo(request.recordId);
    } catch (e) {
      console.warn('获取病历信息失败:', e.message);
    }
    
    res.json({
      success: true,
      data: {
        request,
        ehrInfo: ehrInfo || { recordId: request.recordId }
      }
    });
    
  } catch (error) {
    console.error('获取申请详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取申请详情失败'
    });
  }
};

// ============================================
// 创建访问申请
// ============================================
exports.createRequest = async (req, res) => {
  try {
    const { recordId, reason, validDays = 7 } = req.body;
    const doctorAddress = req.user.address;
    
    // 1. 验证医生角色
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: '只有医生可以申请访问病历'
      });
    }
    
    // 2. 验证参数
    if (!recordId) {
      return res.status(400).json({
        success: false,
        message: '缺少病历ID'
      });
    }
    
    // 3. 获取病历信息
    const ehrInfo = await contractUtils.getEHRInfo(parseInt(recordId));
    
    if (!ehrInfo || !ehrInfo.isActive) {
      return res.status(404).json({
        success: false,
        message: '病历不存在或已失效'
      });
    }
    
    // 4. 检查是否是创建者（无需申请）
    if (ehrInfo.doctorAddress.toLowerCase() === doctorAddress.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: '您是该病历的创建者，无需申请访问'
      });
    }
    
    // 5. 检查是否已有待处理的申请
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
    
    // 6. 创建新申请
    const requestId = accessRequests.length + 1;
    const newRequest = {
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
    
    accessRequests.push(newRequest);
    
    // 7. 记录到智能合约
    await contractUtils.requestAccess(parseInt(recordId), doctorAddress, reason);
    
    console.log(`[Access] 医生 ${doctorAddress} 申请访问病历 #${recordId}，申请ID: ${requestId}`);
    
    res.json({
      success: true,
      message: '访问申请已提交',
      data: {
        requestId,
        recordId: parseInt(recordId),
        patientAddress: ehrInfo.patientAddress,
        status: 'pending',
        createdAt: newRequest.createdAt
      }
    });
    
  } catch (error) {
    console.error('创建访问申请失败:', error);
    res.status(500).json({
      success: false,
      message: '创建访问申请失败'
    });
  }
};

// ============================================
// 撤销访问申请
// ============================================
exports.cancelRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const doctorAddress = req.user.address;
    
    // 1. 查找申请
    const request = accessRequests.find(r => r.id === parseInt(requestId));
    
    if (!request) {
      return res.status(404).json({
        success: false,
        message: '申请不存在'
      });
    }
    
    // 2. 验证身份
    if (request.doctorAddress.toLowerCase() !== doctorAddress.toLowerCase()) {
      return res.status(403).json({
        success: false,
        message: '只能撤销自己的申请'
      });
    }
    
    // 3. 检查状态
    if (request.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `无法撤销状态为 ${request.status} 的申请`
      });
    }
    
    // 4. 更新状态
    request.status = 'cancelled';
    request.processedAt = Date.now();
    
    console.log(`[Access] 医生 ${doctorAddress} 撤销了访问申请 #${requestId}`);
    
    res.json({
      success: true,
      message: '访问申请已撤销'
    });
    
  } catch (error) {
    console.error('撤销申请失败:', error);
    res.status(500).json({
      success: false,
      message: '撤销申请失败'
    });
  }
};

// ============================================
// 批量处理申请
// ============================================
exports.batchProcessRequests = async (req, res) => {
  try {
    const { actions } = req.body; // [{ requestId, action, validDays, reason }]
    const patientAddress = req.user.address;
    
    // 1. 验证患者角色
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: '只有患者可以批量处理申请'
      });
    }
    
    // 2. 处理每个申请
    const results = [];
    
    for (const actionItem of actions) {
      const { requestId, action, validDays = 7, reason } = actionItem;
      
      // 查找申请
      const request = accessRequests.find(
        r => r.id === requestId && 
             r.patientAddress.toLowerCase() === patientAddress.toLowerCase() &&
             r.status === 'pending'
      );
      
      if (!request) {
        results.push({
          requestId,
          success: false,
          error: '申请不存在或无法处理'
        });
        continue;
      }
      
      try {
        if (action === 'approve') {
          // 批准
          request.status = 'approved';
          request.processedAt = Date.now();
          request.processedBy = patientAddress;
          request.validUntil = Date.now() + validDays * 24 * 60 * 60 * 1000;
          
          const validUntilTimestamp = Math.floor(request.validUntil / 1000);
          await contractUtils.approveAccess(
            request.recordId,
            request.doctorAddress,
            patientAddress,
            validUntilTimestamp
          );
          
          results.push({
            requestId,
            success: true,
            action: 'approved'
          });
        } else if (action === 'reject') {
          // 拒绝
          request.status = 'rejected';
          request.processedAt = Date.now();
          request.processedBy = patientAddress;
          request.rejectReason = reason || '患者拒绝授权';
          
          await contractUtils.rejectAccess(
            request.recordId,
            request.doctorAddress,
            patientAddress,
            reason || '患者拒绝授权'
          );
          
          results.push({
            requestId,
            success: true,
            action: 'rejected'
          });
        }
      } catch (error) {
        results.push({
          requestId,
          success: false,
          error: error.message
        });
      }
    }
    
    const approvedCount = results.filter(r => r.action === 'approved').length;
    const rejectedCount = results.filter(r => r.action === 'rejected').length;
    
    res.json({
      success: true,
      message: `已处理 ${results.length} 个申请（批准 ${approvedCount}，拒绝 ${rejectedCount}）`,
      data: {
        total: results.length,
        approved: approvedCount,
        rejected: rejectedCount,
        results
      }
    });
    
  } catch (error) {
    console.error('批量处理申请失败:', error);
    res.status(500).json({
      success: false,
      message: '批量处理申请失败'
    });
  }
};

// ============================================
// 获取授权历史
// ============================================
exports.getGrantedHistory = async (req, res) => {
  try {
    const userAddress = req.user.address;
    
    // 查找已批准的申请
    const grantedRequests = accessRequests.filter(r => {
      if (req.user.role === 'patient') {
        return r.patientAddress.toLowerCase() === userAddress.toLowerCase() &&
               r.status === 'approved';
      } else {
        return r.doctorAddress.toLowerCase() === userAddress.toLowerCase() &&
               r.status === 'approved';
      }
    });
    
    // 排序
    grantedRequests.sort((a, b) => (b.processedAt || 0) - (a.processedAt || 0));
    
    res.json({
      success: true,
      data: {
        total: grantedRequests.length,
        requests: grantedRequests
      }
    });
    
  } catch (error) {
    console.error('获取授权历史失败:', error);
    res.status(500).json({
      success: false,
      message: '获取授权历史失败'
    });
  }
};

// ============================================
// 获取拒绝历史
// ============================================
exports.getRejectedHistory = async (req, res) => {
  try {
    const userAddress = req.user.address;
    
    // 查找已拒绝的申请
    const rejectedRequests = accessRequests.filter(r => {
      if (req.user.role === 'patient') {
        return r.patientAddress.toLowerCase() === userAddress.toLowerCase() &&
               r.status === 'rejected';
      } else {
        return r.doctorAddress.toLowerCase() === userAddress.toLowerCase() &&
               r.status === 'rejected';
      }
    });
    
    // 排序
    rejectedRequests.sort((a, b) => (b.processedAt || 0) - (a.processedAt || 0));
    
    res.json({
      success: true,
      data: {
        total: rejectedRequests.length,
        requests: rejectedRequests
      }
    });
    
  } catch (error) {
    console.error('获取拒绝历史失败:', error);
    res.status(500).json({
      success: false,
      message: '获取拒绝历史失败'
    });
  }
};
