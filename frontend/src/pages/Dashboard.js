import React, { useState, useEffect } from 'react';
import { Card, Statistic, Row, Col, List, Tag, Button } from 'antd';
import {
  FileTextOutlined,
  AuditOutlined,
  KeyOutlined,
  UserOutlined,
  RightOutlined
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalEHRs: 0,
    pendingRequests: 0,
    totalAccesses: 0
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // 获取统计数据
  useEffect(() => {
    fetchStats();
    fetchRecentLogs();
  }, [user]);

  // 获取统计数据
  const fetchStats = async () => {
    try {
      // 获取病历列表
      const ehrResponse = await axios.get('/api/ehr/list', {
        params: {
          userAddress: user.address,
          userType: user.role
        }
      });

      if (ehrResponse.data.success) {
        const ehrs = ehrResponse.data.data;
        
        // 获取访问申请（仅患者）
        let pendingRequests = 0;
        if (user.role === 'patient') {
          // 这里简化处理，实际应该获取访问申请列表
          pendingRequests = 0;
        }

        setStats({
          totalEHRs: ehrs?.length || 0,
          pendingRequests,
          totalAccesses: 0
        });
      }
    } catch (error) {
      console.error('获取统计数据失败:', error);
    }
  };

  // 获取最近的审计日志
  const fetchRecentLogs = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/audit/logs', {
        params: {
          userAddress: user.address,
          limit: 5
        }
      });

      if (response.data.success) {
        setRecentLogs(response.data.data.data || []);
      }
    } catch (error) {
      console.error('获取审计日志失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 获取操作类型显示文本
  const getActionText = (action) => {
    const actionMap = {
      'create': '创建病历',
      'view': '查看病历',
      'request_access': '申请访问',
      'approve_access': '批准访问',
      'reject_access': '拒绝访问',
      'register': '注册账户'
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
      'reject_access': 'red',
      'register': 'purple'
    };
    return colorMap[action] || 'default';
  };

  // 快捷操作
  const quickActions = [
    {
      title: user.role === 'doctor' ? '新建病历' : '查看我的病历',
      icon: <FileTextOutlined style={{ fontSize: '24px', color: '#1890ff' }} />,
      onClick: () => navigate(user.role === 'doctor' ? '/create-ehr' : '/ehr-list')
    },
    {
      title: '审计日志',
      icon: <AuditOutlined style={{ fontSize: '24px', color: '#52c41a' }} />,
      onClick: () => navigate('/audit-logs')
    }
  ];

  // 如果是患者，添加访问申请入口
  if (user.role === 'patient') {
    quickActions.splice(1, 0, {
      title: '访问申请',
      icon: <KeyOutlined style={{ fontSize: '24px', color: '#faad14' }} />,
      onClick: () => navigate('/access-requests')
    });
  }

  return (
    <div>
      {/* 欢迎信息 */}
      <Card style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ marginBottom: '8px' }}>
              欢迎回来，{user.name || user.address}
            </h2>
            <p style={{ color: '#666', margin: 0 }}>
              角色：{user.role === 'doctor' ? '医生' : user.role === 'patient' ? '患者' : '管理员'}
              &nbsp;&nbsp;|&nbsp;&nbsp;
              地址：<span className="address-text">{user.address}</span>
            </p>
          </div>
        </div>
      </Card>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={8}>
          <Card hoverable onClick={() => navigate('/ehr-list')}>
            <Statistic
              title="我的病历数"
              value={stats.totalEHRs}
              prefix={<FileTextOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        
        {user.role === 'patient' && (
          <Col xs={24} sm={12} md={8}>
            <Card hoverable onClick={() => navigate('/access-requests')}>
              <Statistic
                title="待处理申请"
                value={stats.pendingRequests}
                prefix={<KeyOutlined />}
                valueStyle={{ color: '#faad14' }}
              />
            </Card>
          </Col>
        )}
        
        <Col xs={24} sm={12} md={8}>
          <Card hoverable onClick={() => navigate('/audit-logs')}>
            <Statistic
              title="操作记录"
              value={recentLogs.length}
              prefix={<AuditOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        {/* 快捷操作 */}
        <Col xs={24} md={12}>
          <Card title="快捷操作">
            <Row gutter={[16, 16]}>
              {quickActions.map((action, index) => (
                <Col xs={12} key={index}>
                  <Card
                    hoverable
                    onClick={action.onClick}
                    style={{ textAlign: 'center' }}
                  >
                    <div style={{ marginBottom: '12px' }}>
                      {action.icon}
                    </div>
                    <div style={{ fontWeight: 'bold' }}>
                      {action.title}
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>

        {/* 最近操作记录 */}
        <Col xs={24} md={12}>
          <Card 
            title="最近操作记录" 
            extra={
              <Button type="link" onClick={() => navigate('/audit-logs')}>
                查看全部 <RightOutlined />
              </Button>
            }
          >
            {recentLogs.length > 0 ? (
              <List
                dataSource={recentLogs}
                renderItem={(log) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={<Tag color={getActionColor(log.action)}>{getActionText(log.action)}</Tag>}
                      title={
                        <span>
                          病历ID: {log.recordId || 'N/A'}
                        </span>
                      }
                      description={dayjs(log.timestamp).format('YYYY-MM-DD HH:mm:ss')}
                    />
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '24px', color: '#999' }}>
                暂无操作记录
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* 系统提示 */}
      <Card style={{ marginTop: '24px' }}>
        <h3 style={{ marginBottom: '12px' }}>📌 系统提示</h3>
        <ul style={{ color: '#666', lineHeight: '2' }}>
          <li>您的病历数据使用 AES 对称加密后存储在 IPFS 上，哈希值记录在区块链上，确保数据不可篡改</li>
          <li>每次查看病历时，需要先向患者申请访问权限，患者批准后才能解密查看</li>
          <li>所有的授权和访问记录都会永久记录在区块链上，您可以随时通过审计日志追溯</li>
          <li>请妥善保管您的私钥，私钥丢失将无法访问您的账户和病历数据</li>
        </ul>
      </Card>
    </div>
  );
};

export default Dashboard;
