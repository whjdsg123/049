import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Radio, Modal, CopyOutlined } from 'antd';
import { UserOutlined, MailOutlined, KeyOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Register = () => {
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [newAccount, setNewAccount] = useState(null);
  const { register, generateKeys } = useAuth();
  const navigate = useNavigate();

  // 处理表单提交
  const onFinish = async (values) => {
    setLoading(true);
    try {
      // 先生成密钥对
      const keysResult = await generateKeys();
      
      if (!keysResult.success) {
        message.error('生成密钥对失败');
        setLoading(false);
        return;
      }

      // 然后注册用户
      const result = await register(
        values.name,
        values.email || '',
        values.role,
        keysResult.data.address
      );
      
      if (result.success) {
        setNewAccount({
          address: result.data.address,
          publicKey: result.data.publicKey,
          privateKey: result.data.privateKey,
          name: values.name,
          role: values.role
        });
        setShowSuccessModal(true);
      } else {
        message.error(result.message || '注册失败');
      }
    } catch (error) {
      console.error('注册失败:', error);
      message.error('注册失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  // 跳转到登录页面
  const goToLogin = () => {
    navigate('/login');
  };

  // 复制到剪贴板
  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success(`${label} 已复制到剪贴板`);
    }).catch(() => {
      message.error('复制失败，请手动复制');
    });
  };

  // 处理完成按钮
  const handleComplete = () => {
    setShowSuccessModal(false);
    navigate('/login');
  };

  return (
    <div className="login-container">
      <div style={{ width: '450px' }}>
        <div className="login-title">
          <h2 style={{ fontSize: '28px', marginBottom: '8px' }}>注册新账户</h2>
          <p style={{ fontSize: '16px' }}>创建您的区块链电子病历账户</p>
        </div>
        
        <Card className="login-card">
          <Form
            name="register"
            onFinish={onFinish}
            layout="vertical"
            size="large"
          >
            <Form.Item
              name="name"
              label="姓名"
              rules={[
                { required: true, message: '请输入您的姓名' }
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="请输入您的姓名"
              />
            </Form.Item>

            <Form.Item
              name="email"
              label="邮箱（可选）"
              rules={[
                { type: 'email', message: '请输入有效的邮箱地址' }
              ]}
            >
              <Input
                prefix={<MailOutlined />}
                placeholder="请输入邮箱地址"
              />
            </Form.Item>

            <Form.Item
              name="role"
              label="角色"
              rules={[
                { required: true, message: '请选择您的角色' }
              ]}
            >
              <Radio.Group>
                <Radio value="patient">患者</Radio>
                <Radio value="doctor">医生</Radio>
              </Radio.Group>
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                block
                size="large"
                style={{ marginTop: '16px' }}
              >
                注册
              </Button>
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, textAlign: 'center' }}>
              已有账户？
              <Button type="link" onClick={goToLogin}>
                立即登录
              </Button>
            </Form.Item>
          </Form>
        </Card>

        <div style={{ marginTop: '16px', textAlign: 'center', color: 'rgba(255,255,255,0.8)', fontSize: '12px' }}>
          <p>注册后系统将为您生成唯一的以太坊地址和私钥</p>
          <p>请务必妥善保管您的私钥，私钥一旦丢失将无法找回</p>
        </div>
      </div>

      {/* 成功注册弹窗 */}
      <Modal
        title={<div style={{ display: 'flex', alignItems: 'center' }}>
          <CheckCircleOutlined style={{ color: '#52c41a', fontSize: '24px', marginRight: '8px' }} />
          注册成功
        </div>}
        open={showSuccessModal}
        onCancel={handleComplete}
        footer={[
          <Button key="complete" type="primary" onClick={handleComplete} size="large">
            我已保存私钥，去登录
          </Button>
        ]}
        width={600}
      >
        <div style={{ padding: '16px 0' }}>
          <p style={{ marginBottom: '24px', fontSize: '16px' }}>
            恭喜您注册成功！请务必保存以下信息，尤其是<span style={{ color: '#ff4d4f', fontWeight: 'bold' }}>私钥</span>。
          </p>

          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>账户信息</div>
            <div style={{ background: '#f5f5f5', padding: '12px', borderRadius: '4px' }}>
              <div style={{ marginBottom: '8px' }}>
                <span style={{ fontWeight: 'bold' }}>姓名：</span>
                {newAccount?.name}
              </div>
              <div style={{ marginBottom: '8px' }}>
                <span style={{ fontWeight: 'bold' }}>角色：</span>
                {newAccount?.role === 'doctor' ? '医生' : '患者'}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
              以太坊地址
              <Button
                type="link"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(newAccount?.address, '以太坊地址')}
              >
                复制
              </Button>
            </div>
            <div style={{ 
              background: '#f5f5f5', 
              padding: '12px', 
              borderRadius: '4px',
              fontFamily: 'monospace',
              wordBreak: 'break-all',
              fontSize: '14px'
            }}>
              {newAccount?.address}
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
              公钥
              <Button
                type="link"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(newAccount?.publicKey, '公钥')}
              >
                复制
              </Button>
            </div>
            <div style={{ 
              background: '#f5f5f5', 
              padding: '12px', 
              borderRadius: '4px',
              fontFamily: 'monospace',
              wordBreak: 'break-all',
              fontSize: '12px',
              maxHeight: '100px',
              overflow: 'auto'
            }}>
              {newAccount?.publicKey}
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontWeight: 'bold', marginBottom: '8px', color: '#ff4d4f' }}>
              ⚠️ 私钥（请务必保存！）
              <Button
                type="link"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyToClipboard(newAccount?.privateKey, '私钥')}
              >
                复制
              </Button>
            </div>
            <div style={{ 
              background: '#fff2f0', 
              padding: '12px', 
              borderRadius: '4px',
              fontFamily: 'monospace',
              wordBreak: 'break-all',
              fontSize: '12px',
              border: '1px solid #ffccc7'
            }}>
              {newAccount?.privateKey}
            </div>
            <div style={{ marginTop: '8px', color: '#ff4d4f', fontSize: '12px' }}>
              注意：私钥是您账户的唯一凭证，请妥善保管，切勿泄露给他人！
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Register;
