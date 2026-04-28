import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, DatePicker, Select, Space, Button, Input } from 'antd';
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Search } = Input;

const AuditLogs = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({
    actionType: '',
    startDate: null,
    endDate: null
  });

  // 获取审计日志
  useEffect(() => {
    fetchAuditLogs();
  }, [user, pagination.current, pagination.pageSize]);

  // 获取审计日志
  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const params = {
        userAddress: user.address,
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };

      // 日期范围
      if (filters.startDate) {
        params.startDate = filters.startDate.valueOf();
      }
      if (filters.endDate) {
        params.endDate = filters.endDate.valueOf();
      }

      const response = await axios.get('/api/audit/logs', { params });

      if (response.data.success) {
        const data = response.data.data;
        setLogs(data.data || []);
        setPagination(prev => ({
          ...prev,
          total: data.total || 0
        }));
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

  // 表格列定义
  const columns = [
    {
      title: '操作类型',
      dataIndex: 'action',
      key: 'action',
      width: 120,
      render: (action) => (
        <Tag color={getActionColor(action)}>
          {getActionText(action)}
        </Tag>
      )
    },
    {
      title: '病历ID',
      dataIndex: 'recordId',
      key: 'recordId',
      width: 100,
      render: (recordId) => recordId || 'N/A'
    },
    {
      title: '操作用户',
      dataIndex: 'user',
      key: 'user',
      render: (text) => (
        <span className="address-text">{text}</span>
      )
    },
    {
      title: '目标用户',
      dataIndex: 'targetUser',
      key: 'targetUser',
      render: (text) => text ? (
        <span className="address-text">{text}</span>
      ) : 'N/A'
    },
    {
      title: '备注',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true,
      render: (text) => text || '-'
    },
    {
      title: '操作时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (timestamp) => dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss')
    }
  ];

  // 操作类型选项
  const actionTypeOptions = [
    { value: '', label: '全部' },
    { value: 'create', label: '创建病历' },
    { value: 'view', label: '查看病历' },
    { value: 'request_access', label: '申请访问' },
    { value: 'approve_access', label: '批准访问' },
    { value: 'reject_access', label: '拒绝访问' },
    { value: 'register', label: '注册账户' }
  ];

  // 处理表分页
  const handleTableChange = (pagination) => {
    setPagination(prev => ({
      ...prev,
      current: pagination.current,
      pageSize: pagination.pageSize
    }));
  };

  // 处理筛选变化
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  // 处理日期范围变化
  const handleDateRangeChange = (dates) => {
    if (dates && dates.length === 2) {
      setFilters(prev => ({
        ...prev,
        startDate: dates[0].startOf('day'),
        endDate: dates[1].endOf('day')
      }));
    } else {
      setFilters(prev => ({
        ...prev,
        startDate: null,
        endDate: null
      }));
    }
  };

  // 搜索
  const handleSearch = () => {
    setPagination(prev => ({
      ...prev,
      current: 1
    }));
    fetchAuditLogs();
  };

  // 重置
  const handleReset = () => {
    setFilters({
      actionType: '',
      startDate: null,
      endDate: null
    });
    setPagination(prev => ({
      ...prev,
      current: 1
    }));
    setTimeout(fetchAuditLogs, 0);
  };

  return (
    <div>
      <Card title="审计日志">
        {/* 筛选区域 */}
        <div style={{ marginBottom: '16px' }}>
          <Space size="middle" wrap>
            <Select
              placeholder="操作类型"
              value={filters.actionType || undefined}
              onChange={(value) => handleFilterChange('actionType', value)}
              style={{ width: 150 }}
              allowClear
              options={actionTypeOptions}
            />
            
            <RangePicker
              onChange={handleDateRangeChange}
              placeholder={['开始日期', '结束日期']}
              style={{ width: 280 }}
            />
            
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearch}
            >
              搜索
            </Button>
            
            <Button
              icon={<ReloadOutlined />}
              onClick={handleReset}
            >
              重置
            </Button>
          </Space>
        </div>

        {/* 说明文字 */}
        <div style={{ marginBottom: '16px', padding: '12px', background: '#f5f5f5', borderRadius: '4px' }}>
          <p style={{ margin: 0, color: '#666' }}>
            <strong>📋 审计日志说明：</strong>
            以下是您的所有操作记录以及与您相关的病历访问记录。所有记录都存储在区块链上，确保不可篡改，您可以随时追溯谁在何时查看了您的病历。
          </p>
        </div>

        {/* 表格 */}
        <Table
          columns={columns}
          dataSource={logs}
          rowKey={(record, index) => `${record.recordId}-${record.timestamp}-${index}`}
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
          onChange={handleTableChange}
          scroll={{ x: 1000 }}
        />
      </Card>

      {/* 审计日志说明卡片 */}
      <Card style={{ marginTop: '16px' }}>
        <h4 style={{ marginBottom: '12px' }}>🔒 区块链审计日志特性</h4>
        <ul style={{ color: '#666', lineHeight: '2' }}>
          <li>
            <strong>不可篡改：</strong>
            所有审计日志都存储在以太坊区块链上，一旦记录，无法修改或删除
          </li>
          <li>
            <strong>完整追溯：</strong>
            患者可以查看所有医生对自己病历的访问历史，包括申请、批准、查看等操作
          </li>
          <li>
            <strong>透明可信：</strong>
            所有授权行为都需要患者通过区块链交易批准，确保患者完全掌控自己的数据
          </li>
          <li>
            <strong>合规审计：</strong>
            完整的审计日志满足医疗行业的合规要求，可用于监管审计和纠纷处理
          </li>
        </ul>
      </Card>
    </div>
  );
};

export default AuditLogs;
