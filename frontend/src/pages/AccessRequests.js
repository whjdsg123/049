import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Modal, Input, message, Space, Popconfirm } from 'antd';
import { CheckOutlined, CloseOutlined, EyeOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import dayjs from 'dayjs';

const { TextArea } = Input;

const AccessRequests = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState([]);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectModalVisible, setRejectModalVisible] = useState(false);

  // 获取访问申请列表
  useEffect(() => {
    fetchAccessRequests();
  }, [user]);

  // 获取访问申请列表
  const fetchAccessRequests = async () => {
    setLoading(true);
    try {
      // 这里简化处理，实际应该从后端获取访问申请列表
      // 由于我们的后端 API 中没有专门的获取申请列表的接口，
      // 这里我们可以通过审计日志来获取相关的申请记录
      const response = await axios.get('/api/audit/logs', {
        params: {
          userAddress: user.address,
          actionType: 'request_access',
          limit: 50
        }
      });

      if (response.data.success) {
        // 处理数据，模拟访问申请列表
        const logs = response.data.data.data || [];
        const mockRequests = logs.map((log, index) => ({
          id: index,
          recordId: log.recordId,
          doctorAddress: log.user,
          patientAddress: user.address,
          reason: log.reason || '申请查看病历',
          status: 'pending',
          timestamp: log.timestamp
        }));
        
        setRequests(mockRequests);
      }
    } catch (error) {
      console.error('获取访问申请列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 查看详情
  const handleViewDetail = (request) => {
    setSelectedRequest(request);
    setDetailModalVisible(true);
  };

  // 批准申请
  const handleApprove = async (request) => {
    try {
      const response = await axios.post(`/api/ehr/${request.recordId}/approve`, {
        doctorAddress: request.doctorAddress,
        patientAddress: user.address
      });

      if (response.data.success) {
        message.success('已批准访问申请');
        fetchAccessRequests();
      } else {
        message.error(response.data.message || '批准申请失败');
      }
    } catch (error) {
      console.error('批准申请失败:', error);
      message.error('批准申请失败');
    }
  };

  // 打开拒绝弹窗
  const handleRejectClick = (request) => {
    setSelectedRequest(request);
    setRejectReason('');
    setRejectModalVisible(true);
  };

  // 提交拒绝
  const handleReject = async () => {
    if (!selectedRequest) return;

    try {
      const response = await axios.post(`/api/ehr/${selectedRequest.recordId}/reject`, {
        doctorAddress: selectedRequest.doctorAddress,
        patientAddress: user.address,
        reason: rejectReason || '患者拒绝授权'
      });

      if (response.data.success) {
        message.success('已拒绝访问申请');
        setRejectModalVisible(false);
        fetchAccessRequests();
      } else {
        message.error(response.data.message || '拒绝申请失败');
      }
    } catch (error) {
      console.error('拒绝申请失败:', error);
      message.error('拒绝申请失败');
    }
  };

  // 获取状态显示
  const getStatusInfo = (status) => {
    const statusMap = {
      'pending': { text: '待处理', color: 'orange', icon: <ClockCircleOutlined /> },
      'approved': { text: '已批准', color: 'green', icon: <CheckOutlined /> },
      'rejected': { text: '已拒绝', color: 'red', icon: <CloseOutlined /> }
    };
    return statusMap[status] || statusMap['pending'];
  };

  // 表格列定义
  const columns = [
    {
      title: '申请ID',
      dataIndex: 'id',
      key: 'id',
      width: 80
    },
    {
      title: '病历ID',
      dataIndex: 'recordId',
      key: 'recordId',
      width: 100
    },
    {
      title: '申请医生',
      dataIndex: 'doctorAddress',
      key: 'doctorAddress',
      render: (text) => (
        <span className="address-text">{text}</span>
      ),
      ellipsis: true
    },
    {
      title: '申请理由',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true
    },
    {
      title: '申请时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (timestamp) => dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const info = getStatusInfo(status);
        return (
          <Tag icon={info.icon} color={info.color}>
            {info.text}
          </Tag>
        );
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            详情
          </Button>
          
          {record.status === 'pending' && (
            <>
              <Popconfirm
                title="确定批准该访问申请吗？"
                description="批准后，该医生将可以查看您的病历内容"
                onConfirm={() => handleApprove(record)}
                okText="确定"
                cancelText="取消"
              >
                <Button
                  type="link"
                  size="small"
                  style={{ color: '#52c41a' }}
                >
                  批准
                </Button>
              </Popconfirm>
              
              <Button
                type="link"
                size="small"
                style={{ color: '#ff4d4f' }}
                onClick={() => handleRejectClick(record)}
              >
                拒绝
              </Button>
            </>
          )}
        </Space>
      )
    }
  ];

  return (
    <div>
      <Card title="访问申请管理">
        {/* 说明文字 */}
        <div style={{ marginBottom: '16px', padding: '12px', background: '#fff2e8', borderRadius: '4px', border: '1px solid #ffd591' }}>
          <p style={{ margin: 0, color: '#8c4a00' }}>
            <strong>⚠️ 重要提示：</strong>
            以下是医生向您发起的病历访问申请。请仔细核实申请医生的身份和申请理由，
            只有在您通过区块链交易批准后，医生才能解密查看您的病历内容。
            所有授权操作都会永久记录在区块链上。
          </p>
        </div>

        {/* 表格 */}
        <Table
          columns={columns}
          dataSource={requests}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条申请`
          }}
          locale={{
            emptyText: '暂无访问申请'
          }}
        />
      </Card>

      {/* 详情弹窗 */}
      <Modal
        title="访问申请详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedRequest && (
          <div>
            <h4 style={{ marginBottom: '16px' }}>申请信息</h4>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ marginBottom: '8px' }}>
                <strong>病历ID：</strong>{selectedRequest.recordId}
              </div>
              <div style={{ marginBottom: '8px' }}>
                <strong>申请医生地址：</strong>
                <span className="address-text">{selectedRequest.doctorAddress}</span>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <strong>患者地址：</strong>
                <span className="address-text">{selectedRequest.patientAddress}</span>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <strong>申请时间：</strong>
                {dayjs(selectedRequest.timestamp).format('YYYY-MM-DD HH:mm:ss')}
              </div>
              <div style={{ marginBottom: '8px' }}>
                <strong>当前状态：</strong>
                <Tag color={getStatusInfo(selectedRequest.status).color}>
                  {getStatusInfo(selectedRequest.status).text}
                </Tag>
              </div>
            </div>

            <h4 style={{ marginBottom: '12px' }}>申请理由</h4>
            <div style={{ 
              padding: '12px', 
              background: '#f5f5f5', 
              borderRadius: '4px',
              whiteSpace: 'pre-wrap'
            }}>
              {selectedRequest.reason || '无'}
            </div>

            <div style={{ marginTop: '16px', padding: '12px', background: '#e6f7ff', borderRadius: '4px' }}>
              <p style={{ margin: 0, color: '#1890ff' }}>
                <strong>💡 提示：</strong>
                批准该申请后，医生将可以访问您的病历内容。
                所有授权和访问操作都会记录在区块链上，您可以随时通过审计日志查看。
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* 拒绝弹窗 */}
      <Modal
        title="拒绝访问申请"
        open={rejectModalVisible}
        onCancel={() => setRejectModalVisible(false)}
        onOk={handleReject}
        okText="确认拒绝"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <div style={{ marginBottom: '16px' }}>
          <p>请输入拒绝理由（可选）：</p>
        </div>
        <TextArea
          rows={4}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="请输入拒绝理由（可选）"
        />
        <div style={{ marginTop: '16px', color: '#666', fontSize: '12px' }}>
          <p>提示：</p>
          <ul>
            <li>拒绝后，该医生将无法访问您的病历</li>
            <li>您的拒绝理由会记录在区块链上</li>
            <li>医生可以再次发起访问申请</li>
          </ul>
        </div>
      </Modal>

      {/* 访问控制说明 */}
      <Card style={{ marginTop: '16px' }}>
        <h4 style={{ marginBottom: '12px' }}>🔐 访问控制机制说明</h4>
        <ul style={{ color: '#666', lineHeight: '2' }}>
          <li>
            <strong>申请机制：</strong>
            医生需要查看患者病历时，必须先通过区块链发起访问申请
          </li>
          <li>
            <strong>授权机制：</strong>
            患者通过区块链交易批准访问申请，授权记录永久存储在链上
          </li>
          <li>
            <strong>解密机制：</strong>
            医生获得授权后，可以使用 AES 密钥解密查看病历内容
          </li>
          <li>
            <strong>有效期：</strong>
            授权可以设置有效期，过期后医生需要重新申请
          </li>
          <li>
            <strong>可追溯：</strong>
            所有的申请、授权、拒绝和访问操作都会记录在审计日志中，不可篡改
          </li>
        </ul>
      </Card>
    </div>
  );
};

export default AccessRequests;
