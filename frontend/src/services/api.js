// WeBase-Front 默认后端地址（部署后可改为实际地址）
const BASE_URL = 'http://localhost:5002/WeBASE-Front'

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
    return await res.json()
  } catch (err) {
    console.error(`[API] 请求失败: ${endpoint}`, err)
    return null
  }
}

// ========== 账户相关 ==========

/** 获取 WeBase-Front 中所有已创建的账户列表 */
export async function getAccountList() {
  const data = await request('/keyUser/list')
  if (data?.data) return data.data
  return []
}

// ========== 合约交互 ==========

/**
 * 通过 WeBase-Front 发送合约交易（写操作）
 * @param {string} contractAddress 合约地址
 * @param {string} abi 合约 ABI JSON
 * @param {string} funcName 方法名
 * @param {Array} funcParam 参数列表
 * @param {string} user 发起交易的账户地址
 */
export async function sendTransaction(contractAddress, abi, funcName, funcParam, user) {
  const data = await request('/trans/handle', {
    method: 'POST',
    body: JSON.stringify({
      contractAddress,
      funcName,
      funcParam,
      user,
      abi,
      contractAbi: typeof abi === 'string' ? JSON.parse(abi) : abi,
    }),
  })
  return data
}

/**
 * 调用合约只读方法（不消耗 gas）
 * @param {string} contractAddress 合约地址
 * @param {string} abi 合约 ABI JSON
 * @param {string} funcName 方法名
 * @param {Array} funcParam 参数列表
 * @param {string} user 调用账户地址
 */
export async function callContract(contractAddress, abi, funcName, funcParam, user) {
  const data = await request('/trans/call', {
    method: 'POST',
    body: JSON.stringify({
      contractAddress,
      funcName,
      funcParam,
      user,
      contractAbi: typeof abi === 'string' ? JSON.parse(abi) : abi,
    }),
  })
  return data
}
