const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

// ==================== 所有管理员接口都需要认证和管理员角色 ====================

router.use(authenticateJWT);
router.use(requireRole('admin'));

// 获取系统概览统计
router.get('/dashboard', adminController.getDashboardStats);

// ==================== 用户管理 ====================

// 获取所有用户列表
router.get('/users', adminController.getAllUsers);

// 获取单个用户详情
router.get('/users/:address', adminController.getUserDetail);

// 禁用/启用用户
router.put('/users/:address/status', adminController.updateUserStatus);

// 为用户分配机构
router.put('/users/:address/assign-organization', adminController.assignOrganization);

// ==================== 机构管理 ====================

// 创建新机构
router.post('/organizations', adminController.createOrganization);

// 获取所有机构
router.get('/organizations', adminController.getAllOrganizations);

// 获取单个机构详情
router.get('/organizations/:orgId', adminController.getOrganizationDetail);

// 更新机构信息
router.put('/organizations/:orgId', adminController.updateOrganization);

// 禁用/启用机构
router.put('/organizations/:orgId/status', adminController.updateOrganizationStatus);

// ==================== 跨机构共享配置 ====================

// 创建机构间数据共享协议
router.post('/sharing-agreements', adminController.createSharingAgreement);

// 获取所有共享协议
router.get('/sharing-agreements', adminController.getAllSharingAgreements);

// 更新共享协议状态
router.put('/sharing-agreements/:agreementId/status', adminController.updateAgreementStatus);

// ==================== 系统审计 ====================

// 获取完整的审计日志（系统级别）
router.get('/audit-logs', adminController.getSystemAuditLogs);

// 获取系统操作统计
router.get('/system-stats', adminController.getSystemStats);

module.exports = router;
