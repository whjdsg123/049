import React, { useState, useEffect } from 'react';
import { Table, Card, Button, Tag, Modal, Form, Input, message, Space, Popconfirm } from 'antd';
import {
  EyeOutlined,
  KeyOutlined,
  PlusOutlined
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const EHRList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [ehrList, setEhrList] = useState([]);
  const [requestModalVisible, setRequestModalVisible] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [form] = Form.useForm();

  // 获取病历列表
  useEffect(() => {
    fetchEHRList();
  }, [user]);

  // 获取病历列表
  const fetchEHRList = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/ehr/list', {
        params: {
          userAddress: user.address,
          userType: user.role
        }
      });

      if (response.data.success) {
        setEhrList(response.data.data || []);
      }
    } catch (error) {
      console.error('获取病历列表失败:', error);
      message.error('获取病历列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 查看病历详情
  const handleViewDetail = (record) => {
    navigate(`/ehr/${record.id}`);
  };

  // 申请访问
  const handleRequestAccess = (record) => {
    setSelectedRecord(record);
    setRequestModalVisible(true);
    form.resetFields();
  };

  // 提交访问申请
  const handleSubmitRequest = async (values) => {
    if (!selectedRecord) return;

    try {
      const response = await axios.post(`/api/ehr/${selectedRecord.id}/request`, {
        doctorAddress: user.address,
        reason: values.reason
      });

      if (response.data.success) {
        message.success('访问申请已提交，等待患者批准');
        setRequestModalVisible(false);
      } else {
        message.error(response.data.message || '提交申请失败');
      }
    } catch (error) {
      console.error('提交访问申请失败:', error);
      message.error('提交访问申请失败');
    }
  };

  // 表格列定义
  const columns = [
    {
      title: '病历ID',
      dataIndex: 'id',
      key: 'id',
      width: 100
    },
    {
      title: '患者地址',
      dataIndex: 'patientAddress',
      key: 'patientAddress',
      render: (text) => (
        <span className="address-text">{text}</span>
      ),
      ellipsis: true
    },
    {
      title: '医生地址',
      dataIndex: 'doctorAddress',
      key: 'doctorAddress',
      render: (text) => (
        <span className="address-text">{text}</span>
      ),
      ellipsis: true
    },
    {
      title: 'IPFS 哈希',
      dataIndex: 'ipfsHash',
      key: 'ipfsHash',
      render: (text) => (
        <span className="address-text">{text}</span>
      ),
      ellipsis: true
    },
    {
      title: '创建时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (timestamp) => dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss'),
      width: 180
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>
          {isActive ? '有效' : '无效'}
        </Tag>
      ),
      width: 80
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            查看
          </Button>
          
          {/* 医生可以对不是自己创建的病历申请访问 */}
          {user.role === 'doctor' && record.doctorAddress !== user.address && (
            <Button
              type="link"
              icon={<KeyOutlined />}
              onClick={() => handleRequestAccess(record)}
            >
              申请访问
            </Button>
          )}
        </Space>
      )
    }
  ];

  // 根据角色调整列
  if (user.role === 'patient') {
    // 患者不需要看到医生地址相关的操作
  }

  return (
    <div>
      <Card 
        title="我的病历列表"
        extra={
          user.role === 'doctor' && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/create-ehr')}
            >
              新建病历
            </Button>
          )
        }
      >
        <Table
          columns={columns}
          dataSource={ehrList}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
          scroll={{ x: 1000 }}
        />
      </Card>

      {/* 访问申请弹窗 */}
      <Modal
        title="申请访问病历"
        open={requestModalVisible}
        onCancel={() => setRequestModalVisible(false)}
        onOk={() => form.submit()}
        okText="提交申请"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmitRequest}
        >
          <div style={{ marginBottom: '16px', padding: '12px', background: '#f5f5f5', borderRadius: '4px' }}>
            <div><strong>病历ID：</strong>{selectedRecord?.id}</div>
            <div><strong>患者地址：</strong><span className="address-text">{selectedRecord?.patientAddress}</span></div>
            <div><strong>创建时间：</strong>{selectedRecord?.timestamp ? dayjs(selectedRecord.timestamp).format('YYYY-MM-DD HH:mm:ss') : 'N/A'}</div>
          </div>

          <Form.Item
            name="reason"
            label="申请理由"
            rules={[
              { required: true, message: '请输入申请理由' }
            ]}
          >
            <Input.TextArea
              rows={4}
              placeholder="请输入需要访问该病历的理由，患者将根据您的理由决定是否授权"
            />
          </Form.Item>

          <div style={{ color: '#666', fontSize: '12px' }}>
            <p>提示：</p>
            <ul>
              <li>您的访问申请将提交给患者审批</li>
              <li>患者批准后，您将可以解密查看该病历内容</li>
              <li>所有访问操作都会记录在区块链上，患者可随时追溯</li>
            </ul>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default EHRList;
