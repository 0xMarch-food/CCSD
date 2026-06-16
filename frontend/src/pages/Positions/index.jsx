import { useState } from 'react'

// 模拟用户仓位数据
const mockPosition = {
  totalDebt: '1,200',
  totalCollateralValue: '2,100',
  ratio: 175,
  isLiquidatable: false,
  deposits: [
    { asset: 'USDT', amount: '500', valueUsd: '500', share: 24, riskLevel: 1 },
    { asset: 'ETH',  amount: '0.5', valueUsd: '1,215', share: 58, riskLevel: 2 },
    { asset: 'BTC',  amount: '0.009', valueUsd: '385', share: 18, riskLevel: 2 },
  ],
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

const cardHover = (e) => {
  e.currentTarget.style.background = 'rgba(255,255,255,0.06)'
  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'
  e.currentTarget.style.transform = 'translateY(-2px)'
}

const cardLeave = (e) => {
  e.currentTarget.style.background = 'rgba(255,255,255,0.04)'
  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'
  e.currentTarget.style.transform = 'translateY(0)'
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

// ========== 组件 ==========
function Positions() {
  const [redeemAmount, setRedeemAmount] = useState('')
  const [withdrawModal, setWithdrawModal] = useState(null) // { asset, maxAmount }

  const isSafe = mockPosition.ratio >= 150
  const ratioColor = isSafe ? '#52c41a' : mockPosition.ratio >= 120 ? '#faad14' : '#ff4d4f'

  return (
    <div>
      {/* 页面标题 */}
      <h2 style={{ marginBottom: 8, fontSize: 24, fontWeight: 700, color: '#fff' }}>
        我的仓位
      </h2>
      <p style={{ marginBottom: 32, color: 'rgba(255,255,255,0.55)', fontSize: 14 }}>
        查看抵押品明细、管理负债（当前仅演示界面，合约交互后续对接）
      </p>

      {/* ===== 概览卡片 ===== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 24 }}>
        <OverviewCard
          label="已借款"
          value={mockPosition.totalDebt}
          unit="CCSD"
          color="#79DEFF"
        />
        <OverviewCard
          label="抵押品价值"
          value={`$${mockPosition.totalCollateralValue}`}
          unit="USD"
          color="#79DEFF"
        />
        <OverviewCard
          label="当前抵押率"
          value={`${mockPosition.ratio}`}
          unit="%"
          color={ratioColor}
        />

        {/* 清算风险卡片 */}
        <div style={cardStyle}
          onMouseEnter={cardHover} onMouseLeave={cardLeave}
        >
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 12 }}>
            清算风险
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              fontSize: 36, fontWeight: 700,
              color: mockPosition.isLiquidatable ? '#ff4d4f' : '#52c41a',
            }}>
              {mockPosition.isLiquidatable ? '危险' : '安全'}
            </span>
          </div>
          <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>
            {mockPosition.isLiquidatable
              ? '抵押率低于清算阈值，请尽快补充抵押品或还款'
              : '当前抵押率健康，暂无清算风险'
            }
          </div>
        </div>
      </div>

      {/* ===== 抵押品明细 + 还款 ===== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 20, marginBottom: 24 }}>
        {/* 抵押品明细 */}
        <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', margin: 0 }}>
              抵押品明细
            </h3>
          </div>

          {mockPosition.deposits.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 0', color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>
              暂无抵押品，请前往"抵押资产"页面存入
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <th style={thStyle}>资产</th>
                  <th style={thStyle}>数量</th>
                  <th style={thStyle}>价值</th>
                  <th style={thStyle}>占比</th>
                  <th style={thStyle}>操作</th>
                </tr>
              </thead>
              <tbody>
                {mockPosition.deposits.map(d => (
                  <tr key={d.asset} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <td style={tdStyle}>
                      <span style={{ fontWeight: 600, color: '#fff' }}>{d.asset}</span>
                      <span style={{
                        marginLeft: 8, fontSize: 11,
                        color: d.riskLevel <= 2 ? '#52c41a' : '#faad14',
                        background: `${d.riskLevel <= 2 ? '#52c41a' : '#faad14'}15`,
                        padding: '2px 6px', borderRadius: 4,
                      }}>
                        {['', '低', '中', '高'][d.riskLevel]}风险
                      </span>
                    </td>
                    <td style={{ ...tdStyle, fontFamily: 'monospace' }}>{d.amount}</td>
                    <td style={{ ...tdStyle, fontFamily: 'monospace' }}>$ {d.valueUsd}</td>
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ flex: 1, maxWidth: 80, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', borderRadius: 3,
                            background: 'linear-gradient(90deg, #79DEFF, #1CFFFB)',
                            width: `${d.share}%`,
                          }} />
                        </div>
                        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>{d.share}%</span>
                      </div>
                    </td>
                    <td style={tdStyle}>
                      <button
                        style={smallBtn}
                        onClick={() => setWithdrawModal(d)}
                      >
                        提取
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 还款 / 赎回 */}
        <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
          <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', marginBottom: 8 }}>
            还款（赎回）
          </h3>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', marginBottom: 24 }}>
            归还 CCSD 减少负债，归还后抵押率将提升
          </p>

          {/* 当前状态 */}
          <div style={{
            padding: '16px', borderRadius: 10, marginBottom: 20,
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)',
          }}>
            <StateRow label="当前负债" value={`${mockPosition.totalDebt} CCSD`} />
            <StateRow label="当前抵押率" value={`${mockPosition.ratio}%`} color={ratioColor} />
            <StateRow
              label="还款后预估抵押率"
              value={redeemAmount
                ? `${Math.min(999, (parseFloat(mockPosition.totalCollateralValue.replace(',','')) /
                    (parseFloat(mockPosition.totalDebt.replace(',','')) - parseFloat(redeemAmount)) * 100)).toFixed(0)}%`
                : '--'}
              color={redeemAmount
                ? (parseFloat(mockPosition.totalCollateralValue.replace(',','')) /
                   (parseFloat(mockPosition.totalDebt.replace(',','')) - parseFloat(redeemAmount)) * 100 >= 150 ? '#52c41a' : '#faad14')
                : undefined}
            />
          </div>

          {/* 赎回输入 */}
          <div style={{ position: 'relative' }}>
            <input
              type="number"
              placeholder="归还 CCSD 数量"
              style={{ ...inputStyle, paddingRight: 50 }}
              value={redeemAmount}
              onChange={e => setRedeemAmount(e.target.value)}
            />
            <span style={{
              position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
              fontSize: 13, color: 'rgba(255,255,255,0.4)', pointerEvents: 'none',
            }}>
              CCSD
            </span>
          </div>
          <div style={{ marginTop: 6 }}>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', cursor: 'pointer' }}
              onClick={() => setRedeemAmount(mockPosition.totalDebt.replace(',',''))}
            >
              余额：{mockPosition.totalDebt} CCSD（点击填满）
            </span>
          </div>

          <button
            style={redeemAmount ? btnPrimary : { ...btnPrimary, opacity: 0.4, cursor: 'not-allowed' }}
            disabled={!redeemAmount}
          >
            归还 CCSD
          </button>
        </div>
      </div>

      {/* ===== 提取抵押品弹窗 ===== */}
      {withdrawModal && (
        <WithdrawModal
          asset={withdrawModal}
          onClose={() => setWithdrawModal(null)}
        />
      )}
    </div>
  )
}

// ========== 子组件 ==========

function OverviewCard({ label, value, unit, color }) {
  return (
    <div style={cardStyle}
      onMouseEnter={cardHover} onMouseLeave={cardLeave}
    >
      <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 12 }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 36, fontWeight: 700, color }}>
          {value}
        </span>
        <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)' }}>{unit}</span>
      </div>
    </div>
  )
}

function StateRow({ label, value, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{label}</span>
      <span style={{
        fontSize: 13, fontWeight: 600,
        color: color || 'rgba(255,255,255,0.8)',
        fontFamily: 'monospace',
      }}>
        {value}
      </span>
    </div>
  )
}

function WithdrawModal({ asset, onClose }) {
  const [amount, setAmount] = useState('')

  const newRatio = amount
    ? ((parseFloat(mockPosition.totalCollateralValue.replace(',','')) - parseFloat(amount) * (parseFloat(asset.valueUsd.replace(',','')) / parseFloat(asset.amount)))
       / parseFloat(mockPosition.totalDebt.replace(',','')) * 100).toFixed(0)
    : mockPosition.ratio

  const isStillSafe = parseFloat(newRatio) >= 150

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 2000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        position: 'absolute', inset: 0,
        background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
      }} onClick={onClose} />
      <div style={{
        position: 'relative', width: 400, maxWidth: '90vw',
        padding: '28px', borderRadius: 20,
        background: 'rgba(20,22,40,0.95)',
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
        backdropFilter: 'blur(20px)',
      }}>
        <h3 style={{ fontSize: 18, fontWeight: 600, color: '#fff', marginBottom: 4 }}>
          提取 {asset.asset}
        </h3>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', marginBottom: 24 }}>
          当前抵押 {asset.amount} {asset.asset}（约 $ {asset.valueUsd}）
        </p>

        <div style={{ position: 'relative' }}>
          <input
            type="number"
            placeholder="提取数量"
            style={{ ...inputStyle, paddingRight: 50 }}
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
          <span style={{
            position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
            fontSize: 13, color: 'rgba(255,255,255,0.4)', pointerEvents: 'none',
          }}>
            {asset.asset}
          </span>
        </div>

        {/* 提取后预估 */}
        <div style={{
          padding: '14px', borderRadius: 10, marginTop: 14,
          background: 'rgba(255,255,255,0.03)',
          border: `1px solid ${isStillSafe ? 'rgba(255,255,255,0.05)' : 'rgba(255,77,79,0.15)'}`,
        }}>
          <StateRow label="提取后抵押率" value={`${newRatio}%`} color={isStillSafe ? '#52c41a' : '#ff4d4f'} />
          {!isStillSafe && (
            <div style={{ marginTop: 8, fontSize: 12, color: '#ff4d4f' }}>
              提取后抵押率可能不满足要求，请减少提取数量
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button onClick={onClose} style={{ ...btnSecondary, flex: 1 }}>取消</button>
          <button
            style={amount && isStillSafe ? { ...btnPrimary, flex: 1 } : { ...btnPrimary, flex: 1, opacity: 0.4, cursor: 'not-allowed' }}
            disabled={!amount || !isStillSafe}
          >
            确认提取
          </button>
        </div>
      </div>
    </div>
  )
}

// ========== 按钮样式 ==========
const btnPrimary = {
  width: '100%',
  marginTop: 16,
  padding: '12px 0',
  borderRadius: 10,
  border: 'none',
  background: 'radial-gradient(ellipse at 30% 50%, #ffffff 0%, #79DEFF 40%, #1CFFFB 100%)',
  color: '#050505',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  boxShadow: '0 2px 12px rgba(121,222,255,0.2)',
}

const btnSecondary = {
  ...btnPrimary,
  background: 'rgba(121,222,255,0.12)',
  color: '#79DEFF',
  boxShadow: 'none',
  width: undefined,
  marginTop: 0,
}

const smallBtn = {
  padding: '5px 14px',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'transparent',
  color: 'rgba(255,255,255,0.7)',
  fontSize: 12,
  cursor: 'pointer',
  transition: 'all 0.2s ease',
}

const thStyle = {
  textAlign: 'left',
  padding: '10px 14px',
  fontSize: 12,
  fontWeight: 600,
  color: 'rgba(255,255,255,0.45)',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
}

const tdStyle = {
  padding: '12px 14px',
  fontSize: 14,
  color: 'rgba(255,255,255,0.75)',
}

export default Positions
