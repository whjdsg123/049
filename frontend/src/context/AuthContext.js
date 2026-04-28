import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

// 创建认证上下文
const AuthContext = createContext();

// 认证提供者组件
export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // 初始化时检查本地存储的认证信息
  useEffect(() => {
    const storedToken = localStorage.getItem('auth_token');
    const storedUser = localStorage.getItem('auth_user');
    
    if (storedToken && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
        setIsAuthenticated(true);
      } catch (error) {
        console.error('解析用户信息失败:', error);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
      }
    }
    
    setLoading(false);
  }, []);

  // 登录函数
  const login = async (address, privateKey) => {
    try {
      const response = await axios.post('/api/auth/login', {
        address,
        privateKey
      });

      if (response.data.success) {
        const { token, userInfo } = response.data.data;
        
        // 保存到状态
        setToken(token);
        setUser({
          ...userInfo,
          address,
          privateKey // 注意：实际应用中不应该保存私钥到 localStorage，这里为了演示方便
        });
        setIsAuthenticated(true);

        // 保存到本地存储
        localStorage.setItem('auth_token', token);
        localStorage.setItem('auth_user', JSON.stringify({
          ...userInfo,
          address
        }));

        return { success: true };
      } else {
        return { success: false, message: response.data.message };
      }
    } catch (error) {
      console.error('登录失败:', error);
      return {
        success: false,
        message: error.response?.data?.message || '登录失败，请稍后重试'
      };
    }
  };

  // 注册函数
  const register = async (name, email, role, ethAddress) => {
    try {
      const response = await axios.post('/api/auth/register', {
        name,
        email,
        role,
        ethAddress
      });

      if (response.data.success) {
        const { address, publicKey, privateKey } = response.data.data;
        
        return {
          success: true,
          data: {
            address,
            publicKey,
            privateKey
          }
        };
      } else {
        return { success: false, message: response.data.message };
      }
    } catch (error) {
      console.error('注册失败:', error);
      return {
        success: false,
        message: error.response?.data?.message || '注册失败，请稍后重试'
      };
    }
  };

  // 登出函数
  const logout = () => {
    // 清除状态
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);

    // 清除本地存储
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  };

  // 生成密钥对
  const generateKeys = async (existingPrivateKey) => {
    try {
      const response = await axios.post('/api/auth/generate-keys', {
        existingPrivateKey
      });

      if (response.data.success) {
        return {
          success: true,
          data: response.data.data
        };
      } else {
        return { success: false, message: response.data.message };
      }
    } catch (error) {
      console.error('生成密钥对失败:', error);
      return {
        success: false,
        message: error.response?.data?.message || '生成密钥对失败，请稍后重试'
      };
    }
  };

  // 提供认证上下文
  const value = {
    isAuthenticated,
    user,
    token,
    loading,
    login,
    register,
    logout,
    generateKeys
  };

  if (loading) {
    // 可以返回一个加载组件
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
      加载中...
    </div>;
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// 自定义 Hook 用于使用认证上下文
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
