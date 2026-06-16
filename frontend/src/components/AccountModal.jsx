import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useStore from '../store'

function AccountModal() {
  const navigate = useNavigate()
  const {
    accountList,
    currentAccount,
    fetchAccounts,
    setCurrentAccount,
    showAccountModal,
    setShowAccountModal,
  } = useStore()
  const [loading, setLoading] = useState(false)

  if (!showAccountModal) return null

  const shortAddr = (addr) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : ''

  const handleRefresh = async () => {
    setLoading(true)
    await fetchAccounts()
    setLoading(false)
  }

  const handleSelect = (addr) => {
    setCurrentAccount(addr)
    setShowAccountModal(false)
    navigate('/dashboard')
  }

  return (
    <div style={overlayStyle}>
      <div style={backdropStyle} onClick={() => setShowAccountModal(false)} />
      <div style={modalStyle}>
        <h3 style={titleStyle}>选择操作账户</h3>
        <p style={descStyle}>
          请从 WeBase-Front 已创建的账户中选择一个，后续所有链上操作将使用该账户签名。
        </p>

        {accountList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: 16 }}>
              暂未获取到账户列表
            </p>
            <button style={refreshBtnStyle} onClick={handleRefresh} disabled={loading}>
              {loading ? '刷新中...' : '刷新账户列表'}
            </button>
          </div>
        ) : (
          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {accountList.map((acc) => (
              <div
                key={acc.address}
                style={{
                  ...accountItemStyle,
                  borderColor:
                    currentAccount === acc.address
                      ? 'rgba(121,222,255,0.4)'
                      : 'rgba(255,255,255,0.06)',
                }}
                onClick={() => handleSelect(acc.address)}
              >
                <div style={accountDotStyle} />
                <div>
                  <div style={{ fontSize: 14, fontFamily: 'monospace', color: '#fff' }}>
                    {shortAddr(acc.address)}
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>
                    点击选择此账户
                  </div>
                </div>
                {currentAccount === acc.address && (
                  <span style={currentTagStyle}>当前</span>
                )}
              </div>
            ))}
          </div>
        )}

        <div style={footerStyle}>
          <button style={cancelBtnStyle} onClick={() => setShowAccountModal(false)}>
            取消
          </button>
          <button style={refreshSmallBtnStyle} onClick={handleRefresh} disabled={loading}>
            刷新列表
          </button>
        </div>
      </div>
    </div>
  )
}

// ========== 样式 ==========
const overlayStyle = {
  position: 'fixed',
  inset: 0,
  zIndex: 2000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const backdropStyle = {
  position: 'absolute',
  inset: 0,
  background: 'rgba(0,0,0,0.6)',
  backdropFilter: 'blur(4px)',
}

const modalStyle = {
  position: 'relative',
  width: 440,
  maxWidth: '90vw',
  padding: '32px 28px 24px',
  borderRadius: 20,
  background: 'rgba(20,22,40,0.95)',
  border: '1px solid rgba(255,255,255,0.1)',
  boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
  backdropFilter: 'blur(20px)',
}

const titleStyle = {
  fontFamily: '"Geist", sans-serif',
  fontWeight: 600,
  fontSize: 20,
  color: '#fff',
  marginBottom: 8,
  textAlign: 'center',
}

const descStyle = {
  fontSize: 13,
  color: 'rgba(255,255,255,0.5)',
  lineHeight: '20px',
  marginBottom: 28,
  textAlign: 'center',
}

const accountItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 14,
  padding: '14px 16px',
  marginBottom: 8,
  borderRadius: 12,
  border: '1px solid rgba(255,255,255,0.06)',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
  background: 'rgba(255,255,255,0.03)',
}

const accountDotStyle = {
  width: 10,
  height: 10,
  borderRadius: '50%',
  background: '#52c41a',
  boxShadow: '0 0 8px rgba(82,196,26,0.4)',
  flexShrink: 0,
}

const currentTagStyle = {
  marginLeft: 'auto',
  fontSize: 11,
  color: '#79DEFF',
  padding: '2px 8px',
  borderRadius: 6,
  background: 'rgba(121,222,255,0.1)',
  flexShrink: 0,
}

const footerStyle = {
  display: 'flex',
  justifyContent: 'center',
  gap: 12,
  marginTop: 24,
}

const cancelBtnStyle = {
  padding: '8px 28px',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'transparent',
  color: 'rgba(255,255,255,0.7)',
  fontSize: 14,
  cursor: 'pointer',
}

const refreshSmallBtnStyle = {
  padding: '8px 28px',
  borderRadius: 10,
  border: 'none',
  background: 'rgba(121,222,255,0.15)',
  color: '#79DEFF',
  fontSize: 14,
  cursor: 'pointer',
}

const refreshBtnStyle = {
  padding: '10px 32px',
  borderRadius: 10,
  border: '1px solid rgba(121,222,255,0.3)',
  background: 'rgba(121,222,255,0.1)',
  color: '#79DEFF',
  fontSize: 14,
  cursor: 'pointer',
}

export default AccountModal
