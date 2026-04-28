const express = require('express');
const router = express.Router();
const accessRequestController = require('../controllers/accessRequestController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

// ==================== 所有访问申请接口都需要认证 ====================

router.use(authenticateJWT);

// ==================== 患者相关接口 ====================

// 获取收到的访问申请列表（患者查看谁申请访问自己的病历）
router.get('/received', requireRole('patient'), accessRequestController.getReceivedRequests);

// 获取单个访问申请详情
router.get('/:requestId', accessRequestController.getRequestDetail);

// 批准访问申请（患者批准）
router.post('/:requestId/approve', requireRole('patient'), accessRequestController.approveRequest);

// 拒绝访问申请（患者拒绝）
router.post('/:requestId/reject', requireRole('patient'), accessRequestController.rejectRequest);

// 批量处理访问申请
router.post('/batch-process', requireRole('patient'), accessRequestController.batchProcessRequests);

// ==================== 医生相关接口 ====================

// 发起访问申请（医生申请）
router.post('/create', requireRole('doctor'), accessRequestController.createRequest);

// 获取自己发起的访问申请列表（医生查看自己的申请状态）
router.get('/sent', requireRole('doctor'), accessRequestController.getSentRequests);

// 撤销访问申请
router.post('/:requestId/cancel', requireRole('doctor'), accessRequestController.cancelRequest);

// ==================== 历史记录 ====================

// 获取访问授权历史
router.get('/history/granted', accessRequestController.getGrantedHistory);

// 获取访问拒绝历史
router.get('/history/rejected', accessRequestController.getRejectedHistory);

module.exports = router;
