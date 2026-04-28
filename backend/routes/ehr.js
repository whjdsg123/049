const express = require('express');
const router = express.Router();
const ehrController = require('../controllers/ehrController');
const { authenticateJWT, requireRole, verifySignature } = require('../middleware/auth');

// ==================== 所有 EHR 接口都需要认证 ====================

router.use(authenticateJWT);

// ==================== 医生可操作接口 ====================

// 创建电子病历
router.post('/create', requireRole('doctor'), ehrController.createEHR);

// 申请访问电子病历
router.post('/:recordId/request', requireRole('doctor'), ehrController.requestAccess);

// ==================== 患者可操作接口 ====================

// 批准访问申请（需要签名确认）
router.post('/:recordId/approve', requireRole('patient'), verifySignature, ehrController.approveAccess);

// 拒绝访问申请（需要签名确认）
router.post('/:recordId/reject', requireRole('patient'), verifySignature, ehrController.rejectAccess);

// ==================== 通用接口（患者和医生都可使用）====================

// 获取电子病历列表
router.get('/list', ehrController.getEHRList);

// 获取电子病历详情
router.get('/:recordId', ehrController.getEHRDetail);

// 检查访问权限
router.get('/:recordId/check-access', ehrController.checkAccess);

// ==================== 病历版本控制 ====================

// 更新病历（创建新版本）
router.post('/:recordId/update', requireRole('doctor'), ehrController.updateEHR);

// 获取病历的版本历史
router.get('/:recordId/versions', ehrController.getEHRVersions);

// 获取特定版本的病历详情
router.get('/:recordId/versions/:versionId', ehrController.getEHRVersionDetail);

module.exports = router;
