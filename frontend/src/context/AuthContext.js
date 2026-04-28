import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';

// 创建认证上下文
const AuthContext = createContext();

// 安全工具函数（前端不存储私钥
const SECURITY_NOTE = `
⚠️ 安全提示：
1. 私钥永远不会存储在浏览器的 localStorage 中
2. 推荐使用 MetaMask 或其他钱包进行签名
3. 仅在注册时生成的私钥应立即导出并由用户保存
`;

// 安全存储：仅在内存中短暂存储用户信息（页面刷新会丢失）
const inMemoryAuth = {
  token: null,
  user: null,
  ethProvider: null,
  signer: null
};

// 检查是否有 MetaMask
function hasMetaMask() {
  return typeof window !== 'undefined' && 
         typeof window.ethereum !== 'undefined';
}

// 连接 MetaMask
async function connectMetaMask() {
  if (!hasMetaMask()) {
    throw new Error('未检测到 MetaMask，请先安装 MetaMask 钱包');
  }

  try {
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts'
    });

    const address = accounts[0];

    // 监听账户变化
    window.ethereum.on('accountsChanged', (newAccounts) => {
      console.log('MetaMask 账户变化:', newAccounts);
      // 可以在这里处理账户切换逻辑
    });

    return {
      address,
      provider: window.ethereum
    };
  } catch (error) {
    console.error('连接 MetaMask 失败:', error);
    if (error.code === 4001) {
      throw new Error('用户拒绝了 MetaMask 连接请求');
    }
    throw error;
  }
}

// 使用 MetaMask 签名消息
async function signWithMetaMask(message, address) {
  if (!hasMetaMask()) {
    throw new Error('未检测到 MetaMask');
  }

  try {
    const signature = await window.ethereum.request({
      method: 'personal_sign',
      params: [message, address]
    });

    return signature;
  } catch (error) {
    console.error('签名失败:', error);
    throw error;
  }
}

// 认证提供者组件
export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasMetaMaskWallet, setHasMetaMaskWallet] = useState(false);
  const [ethAddress, setEthAddress] = useState(null);

  // 检查 MetaMask 可用性
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setHasMetaMaskWallet(hasMetaMask());
    }
  }, []);

  // 初始化时检查本地存储的认证信息（仅存储 token，不存储私钥）
  useEffect(() => {
    const storedToken = sessionStorage.getItem('auth_token');
    const storedUser = sessionStorage.getItem('auth_user');
    
    if (storedToken && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        inMemoryAuth.token = storedToken;
        inMemoryAuth.user = parsedUser;
        
        setToken(storedToken);
        setUser(parsedUser);
        setIsAuthenticated(true);
        
        // 设置 axios 默认请求头
        axios.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
      } catch (error) {
        console.error('解析用户信息失败:', error);
        sessionStorage.removeItem('auth_token');
        sessionStorage.removeItem('auth_user');
      }
    }
    
    setLoading(false);
  }, []);

  // 连接 MetaMask
  const connectWallet = useCallback(async () => {
    try {
      const result = await connectMetaMask();
      setEthAddress(result.address);
      return result;
    } catch (error) {
      throw error;
    }
  }, []);

  // 使用签名登录（更安全，不需要传输私钥）
  const loginWithSignature = useCallback(async (address, signature, message) => {
    try {
      const response = await axios.post('/api/auth/login-with-signature', {
        address,
        signature,
        message
      });

      if (response.data.success) {
        const { token, userInfo } = response.data.data;
        
        // 保存到内存
        inMemoryAuth.token = token;
        inMemoryAuth.user = userInfo;
        
        // 保存到 sessionStorage（页面刷新不会丢失，但关闭页面会清除）
        sessionStorage.setItem('auth_token', token);
        sessionStorage.setItem('auth_user', JSON.stringify(userInfo));
        
        // 设置 axios 默认请求头
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        // 更新状态
        setToken(token);
        setUser(userInfo);
        setIsAuthenticated(true);

        return { success: true };
      } else {
        return { success: false, message: response.data.message };
      }
    } catch (error) {
      console.error('签名登录失败:', error);
      return {
        success: false,
        message: error.response?.data?.message || '登录失败，请稍后重试'
      };
    }
  }, []);

  // 传统登录方式（不推荐，私钥会在网络传输）
  const loginWithPrivateKey = useCallback(async (address, privateKey) => {
    console.warn('[安全警告] 使用私钥登录不安全，推荐使用 MetaMask 签名登录');
    
    try {
      const response = await axios.post('/api/auth/login', {
        address,
        privateKey
      });

      if (response.data.success) {
        const { token, userInfo } = response.data.data;
        
        // 保存到内存
        inMemoryAuth.token = token;
        inMemoryAuth.user = userInfo;
        
        // 保存到 sessionStorage
        sessionStorage.setItem('auth_token', token);
        sessionStorage.setItem('auth_user', JSON.stringify(userInfo));
        
        // 设置 axios 默认请求头
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        // 更新状态
        setToken(token);
        setUser(userInfo);
        setIsAuthenticated(true);

        return { success: true };
      } else {
        return { success: false, message: response.data.message };
      }
    } catch (error) {
      console.error('私钥登录失败:', error);
      return {
        success: false,
        message: error.response?.data?.message || '登录失败，请稍后重试'
      };
    }
  }, []);

  // 生成签名消息（用于签名登录）
  const generateSignMessage = useCallback(async (address, action = 'login') => {
    try {
      const response = await axios.post('/api/auth/generate-sign-message', {
        address,
        action
      });

      if (response.data.success) {
        return response.data.data;
      } else {
        throw new Error(response.data.message);
      }
    } catch (error) {
      console.error('生成签名消息失败:', error);
      throw error;
    }
  }, []);

  // 注册用户
  const register = useCallback(async (name, email, role) => {
    try {
      const response = await axios.post('/api/auth/register', {
        name,
        email,
        role
        // 注意：不传入私钥，后端会返回密钥对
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
      console.error('注册失败:', error);
      return {
        success: false,
        message: error.response?.data?.message || '注册失败，请稍后重试'
      };
    }
  }, []);

  // 登出
  const logout = useCallback(() => {
    // 清除内存
    inMemoryAuth.token = null;
    inMemoryAuth.user = null;
    
    // 清除 sessionStorage
    sessionStorage.removeItem('auth_token');
    sessionStorage.removeItem('auth_user');
    
    // 清除 axios 请求头
    delete axios.defaults.headers.common['Authorization'];
    
    // 清除状态
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  // 生成密钥对（仅用于注册，不存储）
  const generateKeys = useCallback(async () => {
    try {
      const response = await axios.post('/api/auth/generate-keys');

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
        message: error.response?.data?.message || '生成密钥对失败'
      };
    }
  }, []);

  // 获取当前内存中的认证信息
  const getInMemoryAuth = useCallback(() => {
    return {
      token: inMemoryAuth.token,
      user: inMemoryAuth.user,
      ethProvider: inMemoryAuth.ethProvider,
      signer: inMemoryAuth.signer
    };
  }, []);

  // 提供认证上下文
  const value = {
    isAuthenticated,
    user,
    token,
    loading,
    hasMetaMask: hasMetaMaskWallet,
    ethAddress,
    
    // 登录方法
    loginWithSignature,
    loginWithPrivateKey,
    connectWallet,
    generateSignMessage,
    signWithMetaMask,
    hasMetaMask,
    
    // 注册和登出
    register,
    logout,
    
    // 其他
    generateKeys,
    getInMemoryAuth,
    
    // 安全提示
    securityNote: SECURITY_NOTE
  };

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div style={{ 
          color: '#fff', 
          fontSize: '18px' 
        }}>
          正在加载认证状态...
        </div>
      </div>
    );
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
