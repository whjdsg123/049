import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Tabs } from 'antd';
import { UserOutlined, KeyOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Login = () => {
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  // 处理表单提交
  const onFinish = async (values) => {
    setLoading(true);
    try {
      const result = await login(values.address, values.privateKey);
      
      if (result.success) {
        message.success('登录成功');
        navigate('/dashboard');
      } else {
        message.error(result.message || '登录失败');
      }
    } catch (error) {
      console.error('登录失败:', error);
      message.error('登录失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  // 跳转到注册页面
  const goToRegister = () => {
    navigate('/register');
  };

  return (
    <div className="login-container">
      <div style={{ width: '400px' }}>
        <div className="login-title">
          <h2 style={{ fontSize: '28px', marginBottom: '8px' }}>区块链电子病历系统</h2>
          <p style={{ fontSize: '16px' }}>安全、可信、不可篡改的电子病历共享平台</p>
        </div>
        
        <Card className="login-card">
          <Form
            name="login"
            onFinish={onFinish}
            layout="vertical"
            size="large"
          >
            <Form.Item
              name="address"
              label="以太坊地址"
              rules={[
                { required: true, message: '请输入您的以太坊地址' }
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="请输入以太坊地址"
              />
            </Form.Item>

            <Form.Item
              name="privateKey"
              label="私钥"
              rules={[
                { required: true, message: '请输入您的私钥' }
              ]}
            >
              <Input.Password
                prefix={<KeyOutlined />}
                placeholder="请输入私钥"
              />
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
                登录
              </Button>
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, textAlign: 'center' }}>
              还没有账户？
              <Button type="link" onClick={goToRegister}>
                立即注册
              </Button>
            </Form.Item>
          </Form>
        </Card>

        <div style={{ marginTop: '16px', textAlign: 'center', color: 'rgba(255,255,255,0.8)', fontSize: '12px' }}>
          <p>提示：私钥由您自己保管，请妥善保存，切勿泄露给他人</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
