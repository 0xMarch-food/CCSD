import { useState } from 'react'

// 模拟可清算仓位数据
const mockLiquidatable = [
  {
    address: '0x3a2b...7f1c',
    asset: 'ETH',
    assetAmount: '1.2',
    assetPrice: 2430,
    collateralUsd: '2,916',
    debt: '2,000',
    ratio: 110,
    threshold: 130,
    penaltyRate: 5,
  },
  {
    address: '0x8d4e...a2b9',
    asset: 'BTC',
    assetAmount: '0.05',
    assetPrice: 43200,
    collateralUsd: '2,160',
    debt: '1,200',
    ratio: 105,
    threshold: 130,
    penaltyRate: 5,
  },
  {
    address: '0x1f7c...d3a5',
    asset: 'SOL',
    assetAmount: '50',
    assetPrice: 120,
    collateralUsd: '6,000',
    debt: '4,500',
    ratio: 133,
    threshold: 150,
    penaltyRate: 8,
  },
]

const assetIcons = { ETH: '◆', BTC: '₿', SOL: '◎', USDT: '₮' }

// ========== 样式 ==========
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

// ========== 组件 ==========
function Liquidation() {
  const [selectedItem, setSelectedItem] = useState(null)

  return (
    <div>
      <h2 style={{ marginBottom: 8, fontSize: 24, fontWeight: 700, color: '#fff' }}>
        清算市场
      </h2>
      <p style={{ marginBottom: 32, color: 'rgba(255,255,255,0.55)', fontSize: 14 }}>
        发现抵押率不足的仓位，执行清算获得抵押品奖励（当前仅演示界面，合约交互后续对接）
      </p>

      {/* 统计摘要 */}
      <div style={{
        ...cardStyle, marginBottom: 24,
        display: 'flex', alignItems: 'center', gap: 32,
        flexWrap: 'wrap',
      }}>
        <StatItem label="可清算仓位" value={mockLiquidatable.length} unit="个" color="#ff4d4f" />
        <StatItem
          label="总可清算债务"
          value={mockLiquidatable.reduce((sum, p) => sum + parseInt(p.debt.replace(',','')), 0).toLocaleString()}
          unit="CCSD"
          color="#faad14"
        />
        <StatItem
          label="清算者潜在收益"
          value={mockLiquidatable.reduce((sum, p) => {
            const maxRepay = parseInt(p.debt.replace(',','')) * 0.5
            const penalty = maxRepay * p.penaltyRate / 100 * 0.5 // 50% 给清算者
            return sum + penalty
          }, 0).toLocaleString()}
          unit="USD"
          color="#52c41a"
        />
      </div>

      {/* 可清算列表 */}
      <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
        <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', marginBottom: 20 }}>
          可清算仓位
        </h3>

        {mockLiquidatable.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>
            当前无可清算仓位，系统运行健康 🎉
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  {['地址', '资产', '已抵押', '债务', '抵押率', '清算奖励', '操作'].map(h => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mockLiquidatable.map(p => {
                  const maxRepay = parseInt(p.debt.replace(',','')) * 0.5
                  const baseCollateral = maxRepay / p.assetPrice
                  const penaltyCollateral = baseCollateral * p.penaltyRate / 100 * 0.5
                  const reward = (penaltyCollateral * p.assetPrice).toFixed(0)

                  return (
                    <tr key={p.address} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                      <td style={tdStyle}>
                        <span style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)' }}>
                          {p.address}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <span style={{ fontWeight: 600, color: '#fff' }}>
                          {assetIcons[p.asset]} {p.asset}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, fontFamily: 'monospace' }}>
                        {p.assetAmount} {p.asset}
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>
                          $ {p.collateralUsd}
                        </div>
                      </td>
                      <td style={{ ...tdStyle, fontFamily: 'monospace', color: '#ff4d4f' }}>
                        {p.debt} CCSD
                      </td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={progressBg}>
                            <div style={{ ...progressFill, width: `${p.ratio}%` }} />
                          </div>
                          <span style={{
                            fontSize: 13, fontWeight: 600, fontFamily: 'monospace',
                            color: p.ratio < 110 ? '#ff4d4f' : '#faad14',
                          }}>
                            {p.ratio}%
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 2 }}>
                          阈值 {p.threshold}%
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <span style={{
                          color: '#52c41a', fontSize: 13, fontWeight: 600, fontFamily: 'monospace',
                        }}>
                          ~$ {reward}
                        </span>
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>
                          罚金 {p.penaltyRate}%
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <button
                          style={liquidateBtn}
                          onClick={() => setSelectedItem(p)}
                        >
                          清算
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 清算规则 */}
      <div style={{ ...cardStyle, marginTop: 24 }} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
        <h3 style={{ fontSize: 17, fontWeight: 600, color: '#fff', marginBottom: 20 }}>
          清算规则
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <RuleCard icon="①" title="触发条件" desc="仓位抵押率低于该资产的清算阈值（如 BTC 的 130%）时，任何人可发起清算" />
          <RuleCard icon="②" title="清算额度" desc="每次清算最多偿还该仓位 50% 的债务，防止一次性清空" />
          <RuleCard icon="③" title="清算奖励" desc="清算者获得等值抵押品 + 清算罚金（如 5%），其中 50% 罚金注入系统储备池" />
          <RuleCard icon="④" title="无需授权" desc="任何人都可以成为清算者，无需管理员审批，可直接调用清算合约" />
        </div>
      </div>

      {/* ===== 清算确认弹窗 ===== */}
      {selectedItem && (
        <LiquidateModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
    </div>
  )
}

// ========== 清算确认弹窗 ==========
function LiquidateModal({ item, onClose }) {
  const maxRepay = parseInt(item.debt.replace(',','')) * 0.5
  const baseCollateral = maxRepay / item.assetPrice
  const penaltyRate = item.penaltyRate / 100
  const penaltyCollateral = baseCollateral * penaltyRate * 0.5 // 50% 给清算者
  const totalReward = (penaltyCollateral * item.assetPrice)

  return (
    <div style={overlayStyle}>
      <div style={backdropStyle} onClick={onClose} />
      <div style={modalStyle}>
        <h3 style={{ fontSize: 18, fontWeight: 600, color: '#fff', marginBottom: 4 }}>
          清算 {item.asset} 仓位
        </h3>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 24, fontFamily: 'monospace' }}>
          {item.address}
        </p>

        {/* 仓位摘要 */}
        <div style={{ ...infoBox, marginBottom: 20 }}>
          <InfoRow label="资产" value={`${item.assetAmount} ${item.asset}`} />
          <InfoRow label="抵押品价值" value={`$ ${item.collateralUsd}`} />
          <InfoRow label="债务" value={`${item.debt} CCSD`} color="#ff4d4f" />
          <InfoRow label="当前抵押率" value={`${item.ratio}%`} color={item.ratio < 110 ? '#ff4d4f' : '#faad14'} />
        </div>

        {/* 清算预估 */}
        <h4 style={{ fontSize: 15, fontWeight: 600, color: '#fff', marginBottom: 12 }}>
          清算收益预估
        </h4>
        <div style={{ ...infoBox, borderColor: 'rgba(82,196,26,0.15)', background: 'rgba(82,196,26,0.04)' }}>
          <div style={{ marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>操作步骤</span>
          </div>
          <FlowStep num={1} text={`需要支付 ${maxRepay.toLocaleString()} CCSD（最多 50% 债务）`} />
          <FlowStep num={2} text={`获得 ${baseCollateral.toFixed(4)} ${item.asset}（等值 $${maxRepay.toLocaleString()}）`} />
          <FlowStep num={3} text={`额外奖励 ${penaltyCollateral.toFixed(4)} ${item.asset}（罚金 $${totalReward.toFixed(0)} 的 50%）`} />
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <InfoRow label="净收益估算" value={`≈ $ ${totalReward.toFixed(0)}`} color="#52c41a" bold />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button onClick={onClose} style={cancelBtn}>取消</button>
          <button style={confirmBtn}>确认清算</button>
        </div>
      </div>
    </div>
  )
}

// ========== 子组件 ==========
function StatItem({ label, value, unit, color }) {
  return (
    <div>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
        <span style={{ fontSize: 24, fontWeight: 700, color, fontFamily: 'monospace' }}>
          {value}
        </span>
        <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)' }}>{unit}</span>
      </div>
    </div>
  )
}

function RuleCard({ icon, title, desc }) {
  return (
    <div style={{
      padding: '16px', borderRadius: 12,
      background: 'rgba(121,222,255,0.04)', border: '1px solid rgba(121,222,255,0.06)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <span style={{ color: '#79DEFF', fontWeight: 700, fontSize: 14 }}>{icon}</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>{title}</span>
      </div>
      <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', lineHeight: '18px', margin: 0 }}>
        {desc}
      </p>
    </div>
  )
}

function InfoRow({ label, value, color, bold }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0' }}>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{label}</span>
      <span style={{
        fontSize: 13, fontWeight: bold ? 700 : 500,
        color: color || 'rgba(255,255,255,0.8)',
        fontFamily: 'monospace',
      }}>
        {value}
      </span>
    </div>
  )
}

function FlowStep({ num, text }) {
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
      <span style={{
        width: 20, height: 20, borderRadius: 6,
        background: 'rgba(82,196,26,0.15)', color: '#52c41a',
        fontSize: 11, fontWeight: 700, textAlign: 'center', lineHeight: '20px',
        flexShrink: 0,
      }}>
        {num}
      </span>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: '20px' }}>
        {text}
      </span>
    </div>
  )
}

// ========== 样式 ==========
const thStyle = {
  textAlign: 'left', padding: '10px 14px', fontSize: 12, fontWeight: 600,
  color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.5px',
}

const tdStyle = {
  padding: '12px 14px', fontSize: 14, color: 'rgba(255,255,255,0.75)',
}

const progressBg = {
  width: 60, height: 4, borderRadius: 2,
  background: 'rgba(255,255,255,0.08)', overflow: 'hidden',
}

const progressFill = {
  height: '100%', borderRadius: 2,
  background: 'linear-gradient(90deg, #ff4d4f, #faad14)',
}

const liquidateBtn = {
  padding: '8px 18px', borderRadius: 8, border: 'none',
  background: 'rgba(255,77,79,0.15)', color: '#ff4d4f',
  fontSize: 13, fontWeight: 600, cursor: 'pointer',
  transition: 'all 0.2s ease',
}

const infoBox = {
  padding: '16px', borderRadius: 12,
  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)',
}

const overlayStyle = {
  position: 'fixed', inset: 0, zIndex: 2000,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}

const backdropStyle = {
  position: 'absolute', inset: 0,
  background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
}

const modalStyle = {
  position: 'relative', width: 440, maxWidth: '90vw',
  padding: '28px', borderRadius: 20,
  background: 'rgba(20,22,40,0.95)',
  border: '1px solid rgba(255,255,255,0.1)',
  boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
  backdropFilter: 'blur(20px)',
}

const confirmBtn = {
  flex: 1, padding: '12px 0', borderRadius: 10, border: 'none',
  background: 'radial-gradient(ellipse at 30% 50%, #ffffff 0%, #ff4d4f 40%, #faad14 100%)',
  color: '#050505', fontSize: 15, fontWeight: 600, cursor: 'pointer',
}

const cancelBtn = {
  flex: 1, padding: '12px 0', borderRadius: 10, border: '1px solid rgba(255,255,255,0.12)',
  background: 'transparent', color: 'rgba(255,255,255,0.7)', fontSize: 15, cursor: 'pointer',
}

export default Liquidation
