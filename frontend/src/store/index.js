import { create } from 'zustand'
import { getAccountList } from '../services/api'

const useStore = create((set, get) => ({
  // ========== 账户状态 ==========
  /** WeBase-Front 中的可选账户列表 */
  accountList: [],
  /** 当前选中的账户地址 */
  currentAccount: null,
  /** 是否正在加载账户列表 */
  loadingAccounts: false,
  /** 账户选择弹窗是否显示 */
  showAccountModal: false,

  // ========== 合约地址（部署后填入） ==========
  contracts: {
    stableToken: '',    // ChuangChainStable.sol（CCSD 代币）
    collateralPool: '', // CollateralPool.sol（抵押池）
    liquidation: '',    // Liquidation.sol（清算模块）
    priceOracle: '',    // PriceOracle.sol（价格预言机）
    stableModule: '',   // StableModule.sol（稳定模块）
  },

  // ========== 账户操作 ==========
  /** 从 WeBase-Front 拉取账户列表 */
  fetchAccounts: async () => {
    set({ loadingAccounts: true })
    const list = await getAccountList()
    set({ accountList: list, loadingAccounts: false })
    // 如果当前无选中账户且有可用账户，自动选第一个
    if (!get().currentAccount && list.length > 0) {
      set({ currentAccount: list[0].address })
    }
  },

  /** 切换当前账户 */
  setCurrentAccount: (address) => set({ currentAccount: address }),

  /** 打开/关闭账户选择弹窗 */
  setShowAccountModal: (show) => set({ showAccountModal: show }),

  // ========== 合约操作 ==========
  /** 设置合约地址 */
  setContractAddress: (name, address) =>
    set((state) => ({
      contracts: { ...state.contracts, [name]: address },
    })),
}))

export default useStore
