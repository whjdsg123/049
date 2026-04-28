const express = require('express');
const router = express.Router();
const ehrController = require('../controllers/ehrController');

// 创建电子病历
router.post('/create', ehrController.createEHR);

// 获取电子病历列表
router.get('/list', ehrController.getEHRList);

// 获取电子病历详情
router.get('/:recordId', ehrController.getEHRDetail);

// 申请访问电子病历
router.post('/:recordId/request', ehrController.requestAccess);

// 批准访问申请
router.post('/:recordId/approve', ehrController.approveAccess);

// 拒绝访问申请
router.post('/:recordId/reject', ehrController.rejectAccess);

module.exports = router;
