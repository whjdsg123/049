const { create } = require('ipfs-http-client');
require('dotenv').config();

// 创建 IPFS 客户端实例
let ipfsClient = null;

// 初始化 IPFS 客户端
function initIPFS() {
  if (ipfsClient) {
    return ipfsClient;
  }
  
  const ipfsConfig = {
    host: process.env.IPFS_HOST || 'localhost',
    port: process.env.IPFS_PORT || 5001,
    protocol: process.env.IPFS_PROTOCOL || 'http'
  };
  
  // 如果配置了 Infura 等公共 IPFS 网关
  if (process.env.IPFS_API_KEY && process.env.IPFS_API_SECRET) {
    ipfsClient = create({
      host: 'ipfs.infura.io',
      port: 5001,
      protocol: 'https',
      headers: {
        authorization: 'Basic ' + Buffer.from(
          `${process.env.IPFS_API_KEY}:${process.env.IPFS_API_SECRET}`
        ).toString('base64')
      }
    });
  } else {
    // 使用本地 IPFS 节点
    ipfsClient = create({
      host: ipfsConfig.host,
      port: ipfsConfig.port,
      protocol: ipfsConfig.protocol
    });
  }
  
  return ipfsClient;
}

// 添加数据到 IPFS
async function addToIPFS(data) {
  try {
    const ipfs = initIPFS();
    
    // 将数据转换为 Buffer
    const buffer = Buffer.from(data, 'utf8');
    
    // 添加到 IPFS
    const result = await ipfs.add(buffer);
    
    // 返回 IPFS 哈希 (CID)
    return result.path;
  } catch (error) {
    console.error('添加数据到 IPFS 失败:', error);
    
    // 如果 IPFS 不可用，使用模拟实现（仅用于开发测试）
    console.warn('使用模拟 IPFS 实现');
    const cryptoUtils = require('./crypto');
    return 'mock_' + cryptoUtils.hashData(data);
  }
}

// 从 IPFS 获取数据
async function getFromIPFS(cid) {
  try {
    const ipfs = initIPFS();
    
    // 从 IPFS 获取数据
    const chunks = [];
    for await (const chunk of ipfs.cat(cid)) {
      chunks.push(chunk);
    }
    
    // 合并数据块
    const buffer = Buffer.concat(chunks);
    
    // 转换为字符串
    return buffer.toString('utf8');
  } catch (error) {
    console.error('从 IPFS 获取数据失败:', error);
    
    // 如果 IPFS 不可用且是 mock 数据，返回空字符串（实际应用中应该抛出错误）
    if (cid.startsWith('mock_')) {
      console.warn('无法获取 mock IPFS 数据');
      return '';
    }
    
    throw error;
  }
}

// 检查 CID 是否存在于 IPFS
async function isPinned(cid) {
  try {
    const ipfs = initIPFS();
    
    // 检查是否被固定
    for await (const pin of ipfs.pin.ls({ paths: cid })) {
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('检查 IPFS 固定状态失败:', error);
    return false;
  }
}

// 固定数据到 IPFS（确保数据不会被垃圾回收）
async function pinToIPFS(cid) {
  try {
    const ipfs = initIPFS();
    
    // 固定数据
    await ipfs.pin.add(cid);
    
    return true;
  } catch (error) {
    console.error('固定数据到 IPFS 失败:', error);
    return false;
  }
}

// 从 IPFS 取消固定数据
async function unpinFromIPFS(cid) {
  try {
    const ipfs = initIPFS();
    
    // 取消固定数据
    await ipfs.pin.rm(cid);
    
    return true;
  } catch (error) {
    console.error('取消固定 IPFS 数据失败:', error);
    return false;
  }
}

module.exports = {
  initIPFS,
  addToIPFS,
  getFromIPFS,
  isPinned,
  pinToIPFS,
  unpinFromIPFS
};
