import { useEffect } from 'react'
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom'
import { Dropdown } from 'antd'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'
import Positions from './pages/Positions'
import Deposit from './pages/Deposit'
import Liquidation from './pages/Liquidation'
import Assets from './pages/Admin/Assets'
import Prices from './pages/Admin/Prices'
import Stability from './pages/Admin/Stability'
import AccountModal from './components/AccountModal'
import logoSvg from './assets/favicon.svg'
import useStore from './store'
import './App.css'

const navItems = [
  { path: '/dashboard', label: '仪表盘' },
  { path: '/positions', label: '我的仓位' },
  { path: '/deposit', label: '抵押资产' },
  { path: '/liquidation', label: '清算市场' },
]

function App() {
  const navigate = useNavigate()
  const { accountList, currentAccount, fetchAccounts, setCurrentAccount, setShowAccountModal } =
    useStore()

  // 页面加载时拉取 WeBase-Front 账户列表
  useEffect(() => {
    fetchAccounts()
  }, [])

  // 截断地址展示：0x1234...5678
  const shortAddr = (addr) => {
    if (!addr) return ''
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  // 账户下拉菜单项
  const accountMenuItems = accountList.map((acc) => ({
    key: acc.address,
    label: (
      <span
        style={{
          fontFamily: 'monospace',
          fontSize: 13,
          color: currentAccount === acc.address ? '#79DEFF' : 'rgba(255,255,255,0.85)',
        }}
      >
        {shortAddr(acc.address)}
      </span>
    ),
  }))

  return (
    <div className="app-container">
      <AccountModal />
      {/* 顶部导航栏 */}
      <nav className="navbar">
        {/* 左侧：Logo + 名称（点击回首页） */}
        <div className="navbar-brand" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
          <img src={logoSvg} alt="CCSD Logo" className="navbar-logo" />
          <span className="navbar-title">CCSD</span>
        </div>

        {/* 中间：导航链接 */}
        <div className="navbar-links">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `nav-link${isActive ? ' active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* 右侧：账户选择 + 连接节点按钮 */}
        <div className="navbar-action">
          {accountList.length > 0 ? (
            <Dropdown
              menu={{
                items: accountMenuItems,
                onClick: ({ key }) => setCurrentAccount(key),
              }}
              trigger={['click']}
            >
              <div className="account-selector">
                <span className="account-dot" />
                <span>{shortAddr(currentAccount)}</span>
              </div>
            </Dropdown>
          ) : (
            <div className="account-selector account-disabled">
              <span className="account-dot account-dot-off" />
              <span>未连接节点</span>
            </div>
          )}
          <button
            className="btn-quick-start"
            onClick={() => setShowAccountModal(true)}
          >
            连接节点
          </button>
        </div>
      </nav>

      {/* 页面内容 */}
      <main className="page-content">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/positions" element={<Positions />} />
          <Route path="/deposit" element={<Deposit />} />
          <Route path="/liquidation" element={<Liquidation />} />
          <Route path="/admin/assets" element={<Assets />} />
          <Route path="/admin/prices" element={<Prices />} />
          <Route path="/admin/stability" element={<Stability />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
