import useStore from '../../store'

// ========== 模拟数据（合约部署后改为从合约读取） ==========
const mockData = {
  totalSupply: '1,250,000',
  price: '1.000',
  reserveBalance: '500,000',
  collateralRatio: '168',
  totalCollateralValue: '2,100,000',
  liquidatableCount: 0,
  // 用户仓位模拟（无账户时为 null）
  userPosition: {
    borrowed: '5,000',
    collateralValue: '8,400',
    ratio: '168',
    riskLevel: '安全',
  },
}

const assetList = [
  { name: 'USDT', riskLevel: 1, ratio: '120%', liquidation: '110%', price: '$1.00' },
  { name: 'ETH',  riskLevel: 2, ratio: '150%', liquidation: '130%', price: '$2,430' },
  { name: 'BTC',  riskLevel: 2, ratio: '150%', liquidation: '130%', price: '$43,200' },
  { name: 'SOL',  riskLevel: 3, ratio: '200%', liquidation: '150%', price: '$120' },
]

const riskLevelLabel = { 1: '低风险', 2: '中风险', 3: '高风险' }
const riskLevelColor = { 1: '#52c41a', 2: '#faad14', 3: '#ff4d4f' }

// ========== 样式常量 ==========
const cardStyle = {
  padding: '28px 24px',
  borderRadius: 16,
  background: 'rgba(255,255,255,0.04)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(255,255,255,0.06)',
  transition: 'all 0.3s ease',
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
function Dashboard() {
  const { currentAccount } = useStore()
  const hasAccount = !!currentAccount

  return (
    <div>
      {/* 页面标题 */}
      <h2 style={{ marginBottom: 8, fontSize: 24, fontWeight: 700, color: '#fff' }}>
        系统概览
      </h2>
      <p style={{ marginBottom: 32, color: 'rgba(255,255,255,0.55)', fontSize: 14 }}>
        CCSD 去中心化稳定币系统核心数据一览
      </p>

      {/* ===== 第一行：4 张核心数据卡片 ===== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 24 }}>
        <StatCard label="CCSD 总发行量" value={mockData.totalSupply} unit="CCSD" />
        <StatCard label="当前锚定价格" value={`$${mockData.price}`} unit="USD" />
        <StatCard label="储备池余额" value={`$${mockData.reserveBalance}`} unit="USD" />
        <StatCard label="系统抵押率" value={mockData.collateralRatio} unit="%" highlight />
      </div>

      {/* ===== 第二行：系统健康度 + 我的仓位 ===== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 20, marginBottom: 24 }}>
        {/* 系统健康度 */}
        <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
          <SectionTitle title="系统健康度" />
          <HealthRow label="储备率" value="40%" barPercent={40} />
          <HealthRow label="抵押总价值" value={`$${mockData.totalCollateralValue}`} />
          <div style={{ ...healthLabel, marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            可清算仓位：<span style={{ color: mockData.liquidatableCount > 0 ? '#ff4d4f' : '#52c41a' }}>{mockData.liquidatableCount} 个</span>
          </div>
        </div>

        {/* 我的仓位 */}
        <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
          <SectionTitle title="我的仓位" />
          {hasAccount ? (
            <>
              <HealthRow label="已借款" value={`${mockData.userPosition.borrowed} CCSD`} />
              <HealthRow label="抵押品价值" value={`$${mockData.userPosition.collateralValue}`} />
              <HealthRow label="个人抵押率" value={`${mockData.userPosition.ratio}%`} highlight={mockData.userPosition.ratio >= 150} />
              <div style={{ ...healthLabel, marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                清算风险：<span style={{ color: '#52c41a' }}>{mockData.userPosition.riskLevel}</span>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '32px 0', color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>
              请选择账户后查看仓位
            </div>
          )}
        </div>
      </div>

      {/* ===== 第三行：支持的抵押资产表 ===== */}
      <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
        <SectionTitle title="支持的抵押资产" />
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['资产', '风险等级', '抵押率', '清算阈值', '当前价格'].map(h => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assetList.map(asset => (
                <tr key={asset.name} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <td style={tdStyle}>
                    <span style={{ fontWeight: 600, color: '#fff' }}>{asset.name}</span>
                  </td>
                  <td style={tdStyle}>
                    <span style={{ ...riskBadge, color: riskLevelColor[asset.riskLevel], background: `${riskLevelColor[asset.riskLevel]}15` }}>
                      {riskLevelLabel[asset.riskLevel]}
                    </span>
                  </td>
                  <td style={tdStyle}>{asset.ratio}</td>
                  <td style={tdStyle}>{asset.liquidation}</td>
                  <td style={tdStyle}>{asset.price}</td>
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

function StatCard({ label, value, unit, highlight }) {
  return (
    <div style={cardStyle} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
      <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 12 }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{
          fontSize: 36,
          fontWeight: 700,
          color: highlight ? '#52c41a' : '#79DEFF',
        }}>
          {value}
        </span>
        <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)' }}>{unit}</span>
      </div>
    </div>
  )
}

function SectionTitle({ title }) {
  return (
    <div style={{ fontSize: 15, fontWeight: 600, color: '#fff', marginBottom: 20 }}>
      {title}
    </div>
  )
}

function HealthRow({ label, value, barPercent, highlight }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0' }}>
      <span style={healthLabel}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {barPercent !== undefined && (
          <div style={progressBg}>
            <div style={{ ...progressFill, width: `${barPercent}%` }} />
          </div>
        )}
        <span style={{
          fontSize: 15,
          fontWeight: 600,
          color: highlight ? '#52c41a' : '#79DEFF',
          fontFamily: 'monospace',
        }}>
          {value}
        </span>
      </div>
    </div>
  )
}

// ========== 复用的小样式 ==========
const healthLabel = { fontSize: 14, color: 'rgba(255,255,255,0.6)' }

const progressBg = {
  width: 140,
  height: 6,
  borderRadius: 3,
  background: 'rgba(255,255,255,0.08)',
  overflow: 'hidden',
}

const progressFill = {
  height: '100%',
  borderRadius: 3,
  background: 'linear-gradient(90deg, #79DEFF, #1CFFFB)',
  transition: 'width 0.6s ease',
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

const riskBadge = {
  display: 'inline-block',
  padding: '3px 10px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 600,
}

export default Dashboard
