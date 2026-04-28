import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout, Menu, Button, Dropdown, Avatar, message } from 'antd';
import {
  UserOutlined,
  FileTextOutlined,
  AuditOutlined,
  LogoutOutlined,
  PlusOutlined,
  KeyOutlined
} from '@ant-design/icons';
import axios from 'axios';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import EHRList from './pages/EHRList';
import EHRDetail from './pages/EHRDetail';
import CreateEHR from './pages/CreateEHR';
import AuditLogs from './pages/AuditLogs';
import AccessRequests from './pages/AccessRequests';
import { AuthProvider, useAuth } from './context/AuthContext';

const { Header, Content, Sider } = Layout;

// 主应用组件
function AppContent() {
  const { isAuthenticated, user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState('dashboard');

  // 获取用户信息
  useEffect(() => {
    if (isAuthenticated && user) {
      // 可以在这里获取用户详细信息
    }
  }, [isAuthenticated, user]);

  // 处理菜单项点击
  const handleMenuClick = (e) => {
    setCurrentPage(e.key);
  };

  // 处理登出
  const handleLogout = () => {
    logout();
    message.success('已退出登录');
  };

  // 用户菜单
  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人信息',
      disabled: true
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout
    }
  ];

  // 未登录状态 - 显示登录页面
  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  // 已登录状态 - 显示主界面
  // 根据用户角色确定菜单项
  const menuItems = [
    {
      key: 'dashboard',
      icon: <FileTextOutlined />,
      label: '首页'
    },
    {
      key: 'ehr-list',
      icon: <FileTextOutlined />,
      label: user?.role === 'doctor' ? '我的病历' : '我的病历'
    }
  ];

  // 医生可以创建病历
  if (user?.role === 'doctor') {
    menuItems.splice(1, 0, {
      key: 'create-ehr',
      icon: <PlusOutlined />,
      label: '新建病历'
    });
  }

  // 患者可以查看访问申请
  if (user?.role === 'patient') {
    menuItems.push({
      key: 'access-requests',
      icon: <KeyOutlined />,
      label: '访问申请'
    });
  }

  // 所有用户都可以查看审计日志
  menuItems.push({
    key: 'audit-logs',
    icon: <AuditOutlined />,
    label: '审计日志'
  });

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={(value) => setCollapsed(value)}
        theme="dark"
      >
        <div className="logo" style={{
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontSize: collapsed ? '16px' : '20px',
          fontWeight: 'bold',
          background: 'rgba(255, 255, 255, 0.1)'
        }}>
          {collapsed ? 'EHR' : '区块链病历'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[currentPage]}
          onClick={handleMenuClick}
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Header
          className="site-layout-header"
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
          }}
        >
          <div className="header-right">
            <span style={{ marginRight: '16px', color: '#666' }}>
              角色: {user?.role === 'doctor' ? '医生' : user?.role === 'patient' ? '患者' : '管理员'}
            </span>
            <Dropdown
              menu={{ items: userMenuItems }}
              placement="bottomRight"
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer',
                padding: '8px'
              }}>
                <Avatar icon={<UserOutlined />} style={{ marginRight: '8px' }} />
                <span style={{ color: '#333' }}>{user?.name || user?.address}</span>
              </div>
            </Dropdown>
          </div>
        </Header>
        <Content style={{ margin: '24px' }}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/ehr-list" element={<EHRList />} />
            <Route path="/ehr/:recordId" element={<EHRDetail />} />
            <Route path="/create-ehr" element={<CreateEHR />} />
            <Route path="/access-requests" element={<AccessRequests />} />
            <Route path="/audit-logs" element={<AuditLogs />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

// 主应用
function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
