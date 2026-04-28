const contractUtils = require('../utils/contract');

// 获取审计日志列表
exports.getAuditLogs = async (req, res) => {
  try {
    const { page = 1, limit = 20, userAddress, actionType, startDate, endDate } = req.query;
    
    // 从智能合约获取审计日志
    const logs = await contractUtils.getAuditLogs({
      userAddress,
      actionType,
      startDate,
      endDate,
      page: parseInt(page),
      limit: parseInt(limit)
    });
    
    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    console.error('获取审计日志失败:', error);
    res.status(500).json({
      success: false,
      message: '获取审计日志失败',
      error: error.message
    });
  }
};

// 获取特定病历的访问记录
exports.getRecordAccessLogs = async (req, res) => {
  try {
    const { recordId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    // 从智能合约获取特定病历的访问记录
    const logs = await contractUtils.getRecordAccessLogs(
      recordId,
      parseInt(page),
      parseInt(limit)
    );
    
    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    console.error('获取病历访问记录失败:', error);
    res.status(500).json({
      success: false,
      message: '获取病历访问记录失败',
      error: error.message
    });
  }
};

// 获取特定用户的访问历史
exports.getUserAccessHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { userType, page = 1, limit = 20 } = req.query;
    
    let accessHistory;
    
    if (userType === 'doctor') {
      // 获取医生的访问历史（访问过哪些病历）
      accessHistory = await contractUtils.getDoctorAccessHistory(
        userId,
        parseInt(page),
        parseInt(limit)
      );
    } else if (userType === 'patient') {
      // 获取患者的病历被访问历史
      accessHistory = await contractUtils.getPatientAccessHistory(
        userId,
        parseInt(page),
        parseInt(limit)
      );
    } else {
      return res.status(400).json({
        success: false,
        message: '无效的用户类型'
      });
    }
    
    res.json({
      success: true,
      data: accessHistory
    });
  } catch (error) {
    console.error('获取用户访问历史失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户访问历史失败',
      error: error.message
    });
  }
};
