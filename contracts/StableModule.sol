// SPDX-License-Identifier: MIT
pragma solidity ^0.6.10;

// ==================== SafeMath 安全数学库 ====================
library SafeMath {
    function add(uint256 a, uint256 b) internal pure returns (uint256) {
        uint256 c = a + b;
        require(c >= a, "SafeMath: addition overflow");
        return c;
    }
    function sub(uint256 a, uint256 b) internal pure returns (uint256) {
        return sub(a, b, "SafeMath: subtraction overflow");
    }
    function sub(uint256 a, uint256 b, string memory errorMessage) internal pure returns (uint256) {
        require(b <= a, errorMessage);
        uint256 c = a - b;
        return c;
    }
    function mul(uint256 a, uint256 b) internal pure returns (uint256) {
        if (a == 0) return 0;
        uint256 c = a * b;
        require(c / a == b, "SafeMath: multiplication overflow");
        return c;
    }
    function div(uint256 a, uint256 b) internal pure returns (uint256) {
        return div(a, b, "SafeMath: division by zero");
    }
    function div(uint256 a, uint256 b, string memory errorMessage) internal pure returns (uint256) {
        require(b > 0, errorMessage);
        return a / b;
    }
}

// ==================== 接口声明 ====================

interface IChuangChainStable {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function mint(address to, uint256 amount) external;
    function burn(address from, uint256 amount) external;
    function totalSupply() external view returns (uint256);      // 查询总发行量
    function balanceOf(address account) external view returns (uint256); // 查询账户余额
}

interface IPriceOracle {
    function getPrice(address asset) external view returns (uint256);
}

// ==================== 混合稳定机制合约 ====================
/**
 * @title StableModule — 混合稳定机制
 * @dev  这个合约就像一个"自动调节器"，维持CCSD价格稳定在1美元。
 *
 *       工作原理：
 *       ┌─────────────────────────────────────────────────┐
 *       │  CCSD价格 < 0.95 USD（太便宜）                   │
 *       │  → 连续10个区块低于0.95 → 用储备金回购销毁CCSD   │
 *       │  → 供给减少 → 价格上升 → 回到1美元               │
 *       ├─────────────────────────────────────────────────┤
 *       │  0.95 ≤ CCSD价格 ≤ 1.05（正常范围）              │
 *       │  → 什么都不做，重置计数器                        │
 *       ├─────────────────────────────────────────────────┤
 *       │  CCSD价格 > 1.05 USD（太贵）                     │
 *       │  → 连续10个区块高于1.05 → 增发CCSD（总供应量的1%）│
 *       │  → 供给增加 → 价格下降 → 回到1美元               │
 *       └─────────────────────────────────────────────────┘
 *
 *       为什么需要"连续10个区块"？
 *       防止价格短暂波动误触发调节。就像体温计要持续测几分钟才确认发烧。
 *
 *       储备金来源：
 *       - 抵押池铸造时收取的0.3%手续费
 *       - 清算时的50%罚金
 */
contract StableModule {
    using SafeMath for uint256;

    // ---- 核心合约引用 ----
    IChuangChainStable public stableCoin;    // CCSD稳定币合约
    IPriceOracle public priceOracle;          // 价格预言机
    address public owner;                      // 管理员

    // ---- 锚定参数 ----
    uint256 public constant ANCHOR_PRICE = 1e8;             // 锚定价格：1 CCSD = 1 USD（精度1e8）
    uint256 public constant DEPEG_THRESHOLD_DOWN = 95e6;    // 脱锚下限：0.95 USD（95 × 1e6）
    uint256 public constant DEPEG_THRESHOLD_UP = 105e6;     // 脱锚上限：1.05 USD（105 × 1e6）
    uint256 public constant DEPEG_BLOCK_REQUIRED = 10;      // 需要连续10个区块脱锚才触发调节

    // ---- 状态变量 ----
    uint256 public reserveBalance;            // 储备池余额（CCSD数量）
    uint256 public depegDownCount;            // 连续低于下限的区块计数
    uint256 public depegUpCount;              // 连续高于上限的区块计数

    // ---- 事件 ----
    event ReserveDeposited(address indexed from, uint256 amount);
    event BuyBackAndBurned(uint256 amount, uint256 blockNumber); // 回购销毁事件
    event EmergencyMint(uint256 amount, uint256 blockNumber);    // 紧急增发事件
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "StableModule: only owner can call");
        _;
    }

    constructor(address _stableCoin, address _priceOracle) public {
        require(_stableCoin != address(0), "StableModule: invalid CCSD stablecoin");
        require(_priceOracle != address(0), "StableModule: invalid oracle");
        stableCoin = IChuangChainStable(_stableCoin);
        priceOracle = IPriceOracle(_priceOracle);
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ========== 储备池充值 ==========

    // 向储备池存入CCSD（手续费和清算罚金入账）
    // 调用者先approve授权，然后此函数从调用者账户划转CCSD到本合约
    function depositReserve(uint256 amount) external {
        require(amount > 0, "StableModule: amount must be positive");
        // 从调用者账户转CCSD到本合约
        bool success = stableCoin.transferFrom(msg.sender, address(this), amount);
        require(success, "StableModule: CCSD transfer failed");
        reserveBalance = reserveBalance.add(amount);  // 储备金增加
        emit ReserveDeposited(msg.sender, amount);
    }

    // ========== 核心稳定调节函数 ==========

    // 检查当前CCSD价格，自动触发调节
    // 这个函数需要被外部定期调用（可以是脚本、bot、或任何人）
    function checkAndStabilize() external {
        // 从预言机获取CCSD当前价格
        uint256 currentPrice = priceOracle.getPrice(address(stableCoin));

        // 情况1：价格低于0.95 USD（太便宜）
        if (currentPrice < DEPEG_THRESHOLD_DOWN) {
            depegDownCount = depegDownCount.add(1);   // 累计脱锚计数+1
            depegUpCount = 0;                          // 重置上涨计数

            // 连续10个区块低于下限 → 触发回购销毁
            if (depegDownCount >= DEPEG_BLOCK_REQUIRED) {
                _buyBackAndBurn();                     // 回购销毁，减少供给
                depegDownCount = 0;                    // 重置计数
            }
        }
        // 情况2：价格高于1.05 USD（太贵）
        else if (currentPrice > DEPEG_THRESHOLD_UP) {
            depegUpCount = depegUpCount.add(1);        // 累计脱锚计数+1
            depegDownCount = 0;                         // 重置下跌计数

            // 连续10个区块高于上限 → 触发增发
            if (depegUpCount >= DEPEG_BLOCK_REQUIRED) {
                _emergencyMint();                       // 增发CCSD，增加供给
                depegUpCount = 0;                       // 重置计数
            }
        }
        // 情况3：价格在正常范围（0.95 ~ 1.05）
        else {
            depegDownCount = 0;  // 价格回归正常，所有计数器归零
            depegUpCount = 0;
        }
    }

    // ========== 内部调节函数 ==========

    // 回购销毁：用储备金购买CCSD并销毁，减少流通量 → 价格上升
    // 类比：央行用外汇储备买回市场上的本国货币，减少供给，稳定汇率
    function _buyBackAndBurn() internal {
        require(reserveBalance > 0, "StableModule: no reserve balance"); // 储备金不能为空
        uint256 burnAmount = reserveBalance.div(2);  // 每次最多销毁储备金的50%
        // 什么不用100%？防止一次用完，给后续操作留余地
        reserveBalance = reserveBalance.sub(burnAmount);
        stableCoin.burn(address(this), burnAmount);   // 销毁CCSD
        emit BuyBackAndBurned(burnAmount, block.number);
    }

    // 紧急增发：铸造新的CCSD，增加流通量 → 价格下降
    // 类比：央行印钱投入市场，增加供给，降低价格
    function _emergencyMint() internal {
        uint256 totalSupply = stableCoin.totalSupply();  // 获取当前总发行量
        require(totalSupply > 0, "StableModule: total supply is zero");

        uint256 mintAmount = totalSupply.div(100);       // 每次最多增发总供应量的1%
        // 为什么只增发1%？防止过度冲击市场，温和调节
        stableCoin.mint(address(this), mintAmount);      // 铸造CCSD到本合约
        reserveBalance = reserveBalance.add(mintAmount); // 暂存储备池，后续可用于回购
        emit EmergencyMint(mintAmount, block.number);
    }

    // ========== 查询函数 ==========

    // 获取储备池余额
    function getReserveBalance() external view returns (uint256) {
        return reserveBalance;
    }

    // ========== 管理员函数 ==========

    // 转移管理员权限
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "StableModule: invalid new owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}