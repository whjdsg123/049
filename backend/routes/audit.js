const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');

// 获取审计日志列表
router.get('/logs', auditController.getAuditLogs);

// 获取特定病历的访问记录
router.get('/record/:recordId', auditController.getRecordAccessLogs);

// 获取特定用户的访问历史
router.get('/user/:userId', auditController.getUserAccessHistory);

module.exports = router;
