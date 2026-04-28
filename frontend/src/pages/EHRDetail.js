import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Descriptions, Spin, message, Divider, Button, Tag, List, Space } from 'antd';
import { ArrowLeftOutlined, EyeOutlined, AuditOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import dayjs from 'dayjs';

const EHRDetail = () => {
  const { recordId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [ehrInfo, setEhrInfo] = useState(null);
  const [ehrData, setEhrData] = useState(null);
  const [accessLogs, setAccessLogs] = useState([]);

  // 获取病历详情
  useEffect(() => {
    if (recordId) {
      fetchEHRDetail();
      fetchAccessLogs();
    }
  }, [recordId, user]);

  // 获取病历详情
  const fetchEHRDetail = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`/api/ehr/${recordId}`, {
        params: {
          userAddress: user.address
        }
      });

      if (response.data.success) {
        setEhrInfo(response.data.data.ehrInfo);
        setEhrData(response.data.data.data);
      } else {
        message.error(response.data.message || '获取病历详情失败');
      }
    } catch (error) {
      console.error('获取病历详情失败:', error);
      message.error(error.response?.data?.message || '获取病历详情失败，您可能没有访问权限');
    } finally {
      setLoading(false);
    }
  };

  // 获取访问日志
  const fetchAccessLogs = async () => {
    try {
      const response = await axios.get(`/api/audit/record/${recordId}`);
      
      if (response.data.success) {
        setAccessLogs(response.data.data.data || []);
      }
    } catch (error) {
      console.error('获取访问日志失败:', error);
    }
  };

  // 获取操作类型显示文本
  const getActionText = (action) => {
    const actionMap = {
      'create': '创建病历',
      'view': '查看病历',
      'request_access': '申请访问',
      'approve_access': '批准访问',
      'reject_access': '拒绝访问'
    };
    return actionMap[action] || action;
  };

  // 获取操作类型标签颜色
  const getActionColor = (action) => {
    const colorMap = {
      'create': 'green',
      'view': 'blue',
      'request_access': 'orange',
      'approve_access': 'green',
      'reject_access': 'red'
    };
    return colorMap[action] || 'default';
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
        <div style={{ marginTop: '16px' }}>加载病历详情中...</div>
      </div>
    );
  }

  return (
    <div>
      {/* 返回按钮 */}
      <Button
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/ehr-list')}
        style={{ marginBottom: '16px' }}
      >
        返回列表
      </Button>

      {/* 病历基本信息 */}
      <Card title="病历基本信息" style={{ marginBottom: '16px' }}>
        <Descriptions bordered column={2}>
          <Descriptions.Item label="病历ID">{recordId}</Descriptions.Item>
          <Descriptions.Item label="状态">
            <Tag color={ehrInfo?.isActive ? 'green' : 'red'}>
              {ehrInfo?.isActive ? '有效' : '无效'}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="患者地址" span={2}>
            <span className="address-text">{ehrInfo?.patientAddress}</span>
          </Descriptions.Item>
          <Descriptions.Item label="创建医生地址" span={2}>
            <span className="address-text">{ehrInfo?.doctorAddress}</span>
          </Descriptions.Item>
          <Descriptions.Item label="创建时间" span={2}>
            {ehrInfo?.timestamp ? dayjs(ehrInfo.timestamp).format('YYYY-MM-DD HH:mm:ss') : 'N/A'}
          </Descriptions.Item>
          <Descriptions.Item label="IPFS 哈希" span={2}>
            <span className="address-text">{ehrInfo?.ipfsHash}</span>
          </Descriptions.Item>
          <Descriptions.Item label="数据哈希 (SHA-256)" span={2}>
            <span className="address-text">{ehrInfo?.dataHash}</span>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* 病历内容 */}
      {ehrData && (
        <Card title="病历内容" style={{ marginBottom: '16px' }}>
          <Descriptions bordered column={1}>
            <Descriptions.Item label="诊断">
              <div style={{ whiteSpace: 'pre-wrap' }}>{ehrData.diagnosis}</div>
            </Descriptions.Item>
            <Descriptions.Item label="处方">
              <div style={{ whiteSpace: 'pre-wrap' }}>{ehrData.prescription}</div>
            </Descriptions.Item>
            <Descriptions.Item label="检查报告">
              <div style={{ whiteSpace: 'pre-wrap' }}>{ehrData.labReports}</div>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      {/* 访问日志 */}
      <Card title="访问记录（审计日志）">
        <div style={{ marginBottom: '12px', color: '#666' }}>
          以下是该病历的所有访问记录，所有操作均已记录在区块链上，不可篡改。
        </div>
        
        {accessLogs.length > 0 ? (
          <List
            dataSource={accessLogs}
            renderItem={(log) => (
              <List.Item>
                <List.Item.Meta
                  avatar={<Tag color={getActionColor(log.action)}>{getActionText(log.action)}</Tag>}
                  title={
                    <Space>
                      <span>操作用户：<span className="address-text">{log.user}</span></span>
                      {log.targetUser && (
                        <span>→ 目标用户：<span className="address-text">{log.targetUser}</span></span>
                      )}
                    </Space>
                  }
                  description={
                    <Space>
                      <span>{dayjs(log.timestamp).format('YYYY-MM-DD HH:mm:ss')}</span>
                      {log.reason && <span style={{ color: '#999' }}>备注：{log.reason}</span>}
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: '24px', color: '#999' }}>
            暂无访问记录
          </div>
        )}
      </Card>

      {/* 系统说明 */}
      <Card style={{ marginTop: '16px' }}>
        <h4 style={{ marginBottom: '12px' }}>🔒 数据安全说明</h4>
        <ul style={{ color: '#666', lineHeight: '2' }}>
          <li>
            <strong>数据加密：</strong>
            病历内容使用 AES-256 对称加密算法加密后存储在 IPFS 上
          </li>
          <li>
            <strong>密钥保护：</strong>
            AES 密钥使用患者的公钥加密，只有患者可以解密获取
          </li>
          <li>
            <strong>访问控制：</strong>
            医生需要向患者发起访问申请，患者通过区块链交易批准后才能查看
          </li>
          <li>
            <strong>不可篡改：</strong>
            病历的哈希值和所有访问记录都存储在区块链上，确保数据的完整性和可追溯性
          </li>
          <li>
            <strong>数据验证：</strong>
            每次查看病历时，系统会验证数据的完整性（比较哈希值），确保数据未被篡改
          </li>
        </ul>
      </Card>
    </div>
  );
};

export default EHRDetail;
