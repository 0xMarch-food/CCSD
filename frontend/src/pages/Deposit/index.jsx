import { useState } from 'react'

// 模拟资产列表（合约部署后从合约读取）
const assetOptions = [
  { name: 'USDT', riskLevel: 1, ratio: 120, liquidationThreshold: 110, balance: '10,000', price: 1.00 },
  { name: 'ETH',  riskLevel: 2, ratio: 150, liquidationThreshold: 130, balance: '5.2',   price: 2430 },
  { name: 'BTC',  riskLevel: 2, ratio: 150, liquidationThreshold: 130, balance: '0.35',  price: 43200 },
  { name: 'SOL',  riskLevel: 3, ratio: 200, liquidationThreshold: 150, balance: '200',   price: 120 },
]

const riskLabel = { 1: '低风险', 2: '中风险', 3: '高风险' }
const riskColor = { 1: '#52c41a', 2: '#faad14', 3: '#ff4d4f' }

// 模拟用户仓位数据
const mockPosition = {
  deposits: [
    { asset: 'USDT', amount: '500', valueUsd: '500' },
    { asset: 'ETH',  amount: '0.5', valueUsd: '1,215' },
  ],
  totalDebt: '800',
  totalCollateralUsd: '1,715',
  currentRatio: 214,
}

// ========== 样式常量 ==========
const cardStyle = {
  padding: '28px 24px',
  borderRadius: 16,
  background: 'rgba(255,255,255,0.04)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(255,255,255,0.06)',
}

const inputStyle = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.1)',
  background: 'rgba(255,255,255,0.05)',
  color: '#fff',
  fontSize: 15,
  fontFamily: 'monospace',
  outline: 'none',
  boxSizing: 'border-box',
}

const selectStyle = {
  ...inputStyle,
  cursor: 'pointer',
  appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M6 8L1 3h10z' fill='rgba(255,255,255,0.4)'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 14px center',
  paddingRight: 36,
}

const btnPrimary = {
  width: '100%',
  padding: '12px 0',
  borderRadius: 10,
  border: 'none',
  background: 'radial-gradient(ellipse at 30% 50%, #ffffff 0%, #79DEFF 40%, #1CFFFB 100%)',
  color: '#050505',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  boxShadow: '0 2px 12px rgba(121,222,255,0.2)',
  transition: 'all 0.2s ease',
}

const btnSecondary = {
  ...btnPrimary,
  background: 'rgba(121,222,255,0.12)',
  color: '#79DEFF',
  boxShadow: 'none',
}

// ========== 组件 ==========
function Deposit() {
  const [selectedAsset, setSelectedAsset] = useState(assetOptions[0].name)
  const [depositAmount, setDepositAmount] = useState('')
  const [mintAmount, setMintAmount] = useState('')
  const [showApproved, setShowApproved] = useState(false)

  const asset = assetOptions.find(a => a.name === selectedAsset)
  const feeRate = 0.003

  // 预估数据
  const mockDepositValue = depositAmount ? (parseFloat(depositAmount) * asset.price).toFixed(2) : '--'
  const mockMintFee = mintAmount ? (parseFloat(mintAmount) * feeRate).toFixed(2) : '--'
  const mockReceiveAmount = mintAmount ? (parseFloat(mintAmount) * (1 - feeRate)).toFixed(2) : '--'
  const mockNewRatio = (mintAmount && mockPosition.totalCollateralUsd)
    ? ((parseFloat(mockPosition.totalCollateralUsd.replace(',','')) /
       (parseFloat(mockPosition.totalDebt.replace(',','')) + parseFloat(mintAmount))) * 100).toFixed(0)
    : '--'

  return (
    <div>
      {/* 页面标题 */}
      <h2 style={{ marginBottom: 8, fontSize: 24, fontWeight: 700, color: '#fff' }}>
        抵押资产
      </h2>
      <p style={{ marginBottom: 32, color: 'rgba(255,255,255,0.55)', fontSize: 14 }}>
        存入抵押品 → 借出 CCSD 稳定币（当前仅演示界面，合约交互后续对接）
      </p>

      {/* ===== 两步操作卡片 ===== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 20, marginBottom: 24 }}>
        {/* 步骤1：存入抵押品 */}
        <div style={cardStyle}>
          <StepBadge num={1} />
          <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', marginTop: 12, marginBottom: 20 }}>
            存入抵押品
          </h3>

          {/* 选择资产 */}
          <Label>选择资产</Label>
          <select
            style={selectStyle}
            value={selectedAsset}
            onChange={e => setSelectedAsset(e.target.value)}
          >
            {assetOptions.map(a => (
              <option key={a.name} value={a.name} style={{ background: '#1a1c2e', color: '#fff' }}>
                {a.name} — {riskLabel[a.riskLevel]}（抵押率 {a.ratio}%）
              </option>
            ))}
          </select>

          {/* 风险提示 */}
          <div style={{
            padding: '8px 12px', borderRadius: 8, marginTop: 10,
            background: `${riskColor[asset.riskLevel]}10`,
            border: `1px solid ${riskColor[asset.riskLevel]}20`,
          }}>
            <span style={{ fontSize: 12, color: riskColor[asset.riskLevel] }}>
              风险等级：{riskLabel[asset.riskLevel]} | 抵押率要求：{asset.ratio}%
            </span>
          </div>

          {/* 抵押数量 */}
          <Label style={{ marginTop: 18 }}>抵押数量</Label>
          <div style={{ position: 'relative' }}>
            <input
              type="number"
              placeholder="0.00"
              style={{ ...inputStyle, paddingRight: 50 }}
              value={depositAmount}
              onChange={e => setDepositAmount(e.target.value)}
            />
            <span style={{
              position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
              fontSize: 13, color: 'rgba(255,255,255,0.4)', pointerEvents: 'none',
            }}>
              {asset.name}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>
              余额：{asset.balance} {asset.name}
            </span>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>
              约 $ {mockDepositValue}
            </span>
          </div>

          {/* 操作按钮 */}
          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button
              style={depositAmount ? btnSecondary : { ...btnSecondary, opacity: 0.4, cursor: 'not-allowed' }}
              disabled={!depositAmount}
              onClick={() => setShowApproved(true)}
            >
              {showApproved ? '✓ 已授权' : '授权 Approve'}
            </button>
            <button
              style={showApproved && depositAmount ? btnPrimary : { ...btnPrimary, opacity: 0.4, cursor: 'not-allowed' }}
              disabled={!showApproved || !depositAmount}
            >
              存入
            </button>
          </div>
        </div>

        {/* 步骤2：借出 CCSD */}
        <div style={cardStyle}>
          <StepBadge num={2} />
          <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', marginTop: 12, marginBottom: 20 }}>
            借出 CCSD
          </h3>

          <Label>借款金额</Label>
          <div style={{ position: 'relative' }}>
            <input
              type="number"
              placeholder="0.00"
              style={{ ...inputStyle, paddingRight: 50 }}
              value={mintAmount}
              onChange={e => setMintAmount(e.target.value)}
            />
            <span style={{
              position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
              fontSize: 13, color: 'rgba(255,255,255,0.4)', pointerEvents: 'none',
            }}>
              CCSD
            </span>
          </div>

          {/* 费用预览 */}
          <div style={{ marginTop: 16, padding: '16px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
            <FeeRow label="借款金额" value={mintAmount ? `${mintAmount} CCSD` : '--'} />
            <FeeRow label="手续费（0.3%）" value={mintAmount ? `- ${mockMintFee} CCSD` : '--'} />
            <FeeRow label="实到金额" value={mintAmount ? `${mockReceiveAmount} CCSD` : '--'} highlight />
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <FeeRow label="预估抵押率" value={mintAmount ? `${mockNewRatio}%` : '--'} highlight={mockNewRatio !== '--' && parseFloat(mockNewRatio) >= asset.ratio} />
            </div>
          </div>

          <button
            style={mintAmount ? { ...btnPrimary, marginTop: 20 } : { ...btnPrimary, marginTop: 20, opacity: 0.4, cursor: 'not-allowed' }}
            disabled={!mintAmount}
          >
            借出 CCSD
          </button>
        </div>
      </div>

      {/* ===== 我的抵押记录 ===== */}
      <div style={cardStyle}>
        <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', marginBottom: 8 }}>
          我的抵押记录
        </h3>
        <div style={{ marginBottom: 20 }}>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)' }}>
            总负债：{mockPosition.totalDebt} CCSD
          </span>
          <span style={{ margin: '0 12px', color: 'rgba(255,255,255,0.2)' }}>|</span>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)' }}>
            抵押总价值：$ {mockPosition.totalCollateralUsd}
          </span>
          <span style={{ margin: '0 12px', color: 'rgba(255,255,255,0.2)' }}>|</span>
          <span style={{
            fontSize: 13,
            color: mockPosition.currentRatio >= 150 ? '#52c41a' : '#ff4d4f',
            fontWeight: 600,
          }}>
            抵押率：{mockPosition.currentRatio}%
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['资产', '抵押数量', '价值 (USD)', '占比'].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mockPosition.deposits.map(d => (
                <tr key={d.asset} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <td style={tdStyle}>
                    <span style={{ fontWeight: 600, color: '#fff' }}>{d.asset}</span>
                  </td>
                  <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{d.amount}</td>
                  <td style={{ ...tdStyle, fontFamily: 'monospace' }}>$ {d.valueUsd}</td>
                  <td style={tdStyle}>
                    <div style={{ width: '100%', maxWidth: 120, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', borderRadius: 3,
                        background: 'linear-gradient(90deg, #79DEFF, #1CFFFB)',
                        width: `${(parseFloat(d.valueUsd.replace(',','')) / parseFloat(mockPosition.totalCollateralUsd.replace(',','')) * 100).toFixed(0)}%`,
                      }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ========== 子组件 ==========
function StepBadge({ num }) {
  return (
    <span style={{
      display: 'inline-block',
      width: 28, height: 28,
      borderRadius: 8,
      background: 'rgba(121,222,255,0.15)',
      color: '#79DEFF',
      fontSize: 14,
      fontWeight: 700,
      textAlign: 'center',
      lineHeight: '28px',
    }}>
      {num}
    </span>
  )
}

function Label({ children, style }) {
  return (
    <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8, ...style }}>
      {children}
    </div>
  )
}

function FeeRow({ label, value, highlight }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{label}</span>
      <span style={{
        fontSize: 13,
        fontWeight: highlight ? 600 : 400,
        color: highlight === true ? '#52c41a' : highlight === false ? '#ff4d4f' : 'rgba(255,255,255,0.8)',
        fontFamily: 'monospace',
      }}>
        {value}
      </span>
    </div>
  )
}

const thStyle = {
  textAlign: 'left',
  padding: '12px 16px',
  fontSize: 12,
  fontWeight: 600,
  color: 'rgba(255,255,255,0.45)',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
}

const tdStyle = {
  padding: '14px 16px',
  fontSize: 14,
  color: 'rgba(255,255,255,0.75)',
}

export default Deposit
