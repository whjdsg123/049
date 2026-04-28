import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Tabs, Alert, Tag } from 'antd';
import { UserOutlined, KeyOutlined, WalletOutlined, SafetyOutlined, WarningOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Login = () => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('metamask');
  const [walletAddress, setWalletAddress] = useState(null);
  const [signMessage, setSignMessage] = useState(null);
  const { 
    loginWithSignature, 
    loginWithPrivateKey, 
    hasMetaMask, 
    connectWallet,
    generateSignMessage,
    signWithMetaMask 
  } = useAuth();
  const navigate = useNavigate();

  // 处理传统登录
  const onFinishPrivateKey = async (values) => {
    setLoading(true);
    try {
      const result = await loginWithPrivateKey(values.address, values.privateKey);
      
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

  // 连接 MetaMask
  const handleConnectMetaMask = async () => {
    try {
      const result = await connectWallet();
      setWalletAddress(result.address);
      message.success(`已连接 MetaMask: ${result.address.substring(0, 10)}...${result.address.substring(38)}`);
    } catch (error) {
      message.error(error.message || '连接 MetaMask 失败');
    }
  };

  // 使用 MetaMask 签名登录
  const handleMetaMaskLogin = async () => {
    if (!walletAddress) {
      message.warning('请先连接 MetaMask');
      return;
    }

    setLoading(true);
    try {
      // 1. 生成签名消息
      const signData = await generateSignMessage(walletAddress, 'login');
      setSignMessage(signData.message);

      // 2. 请求用户签名
      const signature = await signWithMetaMask(signData.message, walletAddress);

      // 3. 发送到后端验证
      const result = await loginWithSignature(walletAddress, signature, signData.message);

      if (result.success) {
        message.success('签名验证成功，登录成功！');
        navigate('/dashboard');
      } else {
        message.error(result.message || '签名验证失败');
      }
    } catch (error) {
      console.error('MetaMask 登录失败:', error);
      if (error.code === 4001) {
        message.error('您拒绝了签名请求');
      } else {
        message.error(error.message || '登录失败，请稍后重试');
      }
    } finally {
      setLoading(false);
    }
  };

  // 跳转到注册页面
  const goToRegister = () => {
    navigate('/register');
  };

  // 定义标签页
  const tabItems = [
    {
      key: 'metamask',
      label: (
        <span>
          <WalletOutlined /> MetaMask 登录
          <Tag color="green" style={{ marginLeft: 8 }}>推荐</Tag>
        </span>
      )
    },
    {
      key: 'privatekey',
      label: (
        <span>
          <KeyOutlined /> 私钥登录
          <Tag color="orange" style={{ marginLeft: 8 }}>不推荐</Tag>
        </span>
      )
    }
  ];

  return (
    <div className="login-container">
      <div style={{ width: '450px' }}>
        <div className="login-title">
          <h2 style={{ fontSize: '28px', marginBottom: '8px' }}>区块链电子病历系统</h2>
          <p style={{ fontSize: '16px' }}>安全、可信、不可篡改的电子病历共享平台</p>
        </div>
        
        <Card className="login-card">
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={tabItems}
          />

          {/* MetaMask 登录 */}
          {activeTab === 'metamask' && (
            <div style={{ padding: '16px 0' }}>
              {/* 安全提示 */}
              <Alert
                message={
                  <span>
                    <SafetyOutlined style={{ marginRight: 8 }} />
                    推荐使用 MetaMask 登录：私钥不会离开您的钱包，更安全！
                  </span>
                }
                type="success"
                showIcon
                style={{ marginBottom: '16px' }}
              />

              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                {!walletAddress ? (
                  <div>
                    <p style={{ marginBottom: '16px', color: '#666' }}>
                      连接您的 MetaMask 钱包进行安全登录
                    </p>
                    <Button
                      type="primary"
                      size="large"
                      icon={<WalletOutlined />}
                      onClick={handleConnectMetaMask}
                      style={{ height: '48px', fontSize: '16px', padding: '0 32px' }}
                      disabled={!hasMetaMask}
                    >
                      {hasMetaMask ? '连接 MetaMask' : '未检测到 MetaMask'}
                    </Button>
                    {!hasMetaMask && (
                      <p style={{ marginTop: '12px', color: '#999', fontSize: '12px' }}>
                        请先安装 MetaMask 浏览器插件
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <p style={{ marginBottom: '8px', color: '#52c41a' }}>
                      ✓ 已连接钱包
                    </p>
                    <p style={{ 
                      fontFamily: 'monospace', 
                      fontSize: '14px',
                      background: '#f5f5f5',
                      padding: '8px 12px',
                      borderRadius: '4px',
                      marginBottom: '16px'
                    }}>
                      {walletAddress}
                    </p>
                    <Button
                      type="primary"
                      size="large"
                      onClick={handleMetaMaskLogin}
                      loading={loading}
                      style={{ height: '48px', fontSize: '16px', padding: '0 32px' }}
                    >
                      签名登录
                    </Button>
                  </div>
                )}
              </div>

              <div style={{ marginTop: '16px', padding: '12px', background: '#e6f7ff', borderRadius: '4px' }}>
                <h4 style={{ marginBottom: '8px', color: '#1890ff' }}>MetaMask 登录优势</h4>
                <ul style={{ margin: 0, paddingLeft: '20px', color: '#666', fontSize: '13px', lineHeight: '1.8' }}>
                  <li>私钥永远不会离开您的钱包</li>
                  <li>使用签名验证身份，更安全</li>
                  <li>与以太坊生态无缝集成</li>
                  <li>支持硬件钱包（Ledger, Trezor 等）</li>
                </ul>
              </div>
            </div>
          )}

          {/* 私钥登录 */}
          {activeTab === 'privatekey' && (
            <div style={{ padding: '16px 0' }}>
              {/* 安全警告 */}
              <Alert
                message={
                  <span>
                    <WarningOutlined style={{ marginRight: 8 }} />
                    安全警告：私钥登录方式不安全，私钥会在网络传输！
                  </span>
                }
                type="warning"
                showIcon
                style={{ marginBottom: '16px' }}
              />

              <Form
                name="privatekey-login"
                onFinish={onFinishPrivateKey}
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
                    placeholder="例如：0x742d35Cc6634C0532925a3b844Bc9e85856868"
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
                    placeholder="请输入私钥（以 0x 开头或不带 0x）"
                  />
                </Form.Item>

                <Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={loading}
                    block
                    size="large"
                    danger
                    style={{ marginTop: '8px' }}
                  >
                    登录（不安全）
                  </Button>
                </Form.Item>
              </Form>

              <div style={{ marginTop: '16px', padding: '12px', background: '#fff2e8', borderRadius: '4px' }}>
                <h4 style={{ marginBottom: '8px', color: '#fa8c16' }}>安全风险</h4>
                <ul style={{ margin: 0, paddingLeft: '20px', color: '#666', fontSize: '13px', lineHeight: '1.8' }}>
                  <li>私钥会明文传输到服务器</li>
                  <li>可能被中间人攻击截获</li>
                  <li>仅用于开发和测试环境</li>
                  <li>生产环境强烈推荐使用 MetaMask</li>
                </ul>
              </div>
            </div>
          )}

          {/* 底部注册链接 */}
          <div style={{ marginTop: '24px', textAlign: 'center', paddingTop: '16px', borderTop: '1px solid #f0f0f0' }}>
            还没有账户？
            <Button type="link" onClick={goToRegister}>
              立即注册
            </Button>
          </div>
        </Card>

        <div style={{ marginTop: '16px', textAlign: 'center', color: 'rgba(255,255,255,0.8)', fontSize: '12px' }}>
          <p>提示：私钥由您自己保管，请妥善保存，切勿泄露给他人</p>
          <p>推荐使用 MetaMask 钱包进行安全登录</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
