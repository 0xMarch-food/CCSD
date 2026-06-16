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

// CCSD稳定币接口（清算合约需要销毁CCSD）
interface IChuangChainStable {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function burn(address from, uint256 amount) external;
}

// MockAsset资产接口（清算合约需要转移扣押的抵押物）
interface IMockAsset {
    function transfer(address to, uint256 amount) external returns (bool);
}

// 抵押池接口
interface ICollateralPool {
    struct AssetConfig {
        bool isEnabled;
        uint8 riskLevel;
        uint256 collateralRatio;
        uint256 liquidationThreshold;
        uint256 liquidationPenalty;
    }
    function assetConfigs(address asset) external view returns (bool, uint8, uint256, uint256, uint256);
    function userPositions(address user) external view returns (uint256 totalDebt);
    function getUserAssetValue(address user, address asset) external view returns (uint256);
    function getUserCollateralRatio(address user) external view returns (uint256);
    function getMinRequiredRatio(address user) external view returns (uint256);
    function liquidatePosition(address user, address asset, uint256 debtRepaid, uint256 collateralSeized) external;
}

// 价格预言机接口
interface IPriceOracle {
    function getPrice(address asset) external view returns (uint256);
}

// ==================== 自动清算合约 ====================
/**
 * @title Liquidation — 清算合约
 * @dev  处理坏账：用户抵押率不足时，任何人都可以来"帮他还债"并拿走他的抵押物。
 *
 *       清算流程（用例子说明）：
 *       1. 张三抵押了150美元的ETH，借了100 CCSD（抵押率150%）
 *       2. ETH价格暴跌，张三的抵押物只值105美元（抵押率105% < 清算阈值130%）
 *       3. 李四调用 liquidate(张三, ETH地址)
 *       4. 李四用自己的CCSD帮张三还债（最多还50%）
 *       5. 李四拿走张三的ETH（等值+5%罚金奖励）
 *       6. 罚金的50%归李四，50%注入储备池
 *
 *       为什么要限制单次最多清算50%？
 *       防止恶意清算者一次性把用户资产全部清空，给用户留一些余地。
 */
contract Liquidation {
    using SafeMath for uint256;

    // ---- 核心合约引用 ----
    ICollateralPool public collateralPool;    // 抵押池（查仓位、扣抵押物）
    IChuangChainStable public stableCoin;      // CCSD稳定币（销毁清算者归还的CCSD）
    IPriceOracle public priceOracle;            // 价格预言机（查资产价格）
    address public feeReserve;                   // 手续费储备池地址
    address public owner;                        // 管理员

    // ---- 常量 ----
    uint256 public constant PRICE_PRECISION = 1e8;         // 价格精度
    uint256 public constant RATIO_PRECISION = 100;         // 比率精度
    uint256 public constant MAX_LIQUIDATION_RATIO = 50;    // 单次最多清算50%债务，防止过度清算

    // ---- 事件 ----
    event PositionLiquidated(
        address indexed user,          // 被清算的用户
        address indexed asset,         // 被扣押的资产类型
        address indexed liquidator,    // 清算者（谁发起的清算）
        uint256 debtRepaid,            // 清算了多少CCSD债务
        uint256 collateralSeized,      // 清算者拿走了多少抵押物
        uint256 penalty                 // 罚金金额
    );
    event FeeReserveSet(address indexed feeReserve);
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Liquidation: only owner can call");
        _;
    }

    constructor(
        address _collateralPool,
        address _stableCoin,
        address _priceOracle,
        address _feeReserve
    ) public {
        require(_collateralPool != address(0), "Liquidation: invalid pool");
        require(_stableCoin != address(0), "Liquidation: invalid CCSD stablecoin");
        require(_priceOracle != address(0), "Liquidation: invalid oracle");
        require(_feeReserve != address(0), "Liquidation: invalid reserve");

        collateralPool = ICollateralPool(_collateralPool);
        stableCoin = IChuangChainStable(_stableCoin);
        priceOracle = IPriceOracle(_priceOracle);
        feeReserve = _feeReserve;
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ========== 查询函数 ==========

    // 检查用户仓位是否可清算
    // 判断条件：当前抵押率 < 最低要求抵押率
    function isLiquidatable(address user) public view returns (bool) {
        uint256 currentRatio = collateralPool.getUserCollateralRatio(user);   // 当前抵押率
        uint256 minThreshold = collateralPool.getMinRequiredRatio(user);      // 最低要求
        return currentRatio < minThreshold;  // 不够就返回true（可清算）
    }

    // ========== 清算执行函数 ==========

    // 执行清算：任何人可调用，清算抵押率不足的仓位
    // @param user   被清算的用户地址
    // @param asset  要扣押哪种抵押资产
    function liquidate(address user, address asset) external {
        // 第1步：确认仓位确实资不抵债
        require(isLiquidatable(user), "Liquidation: position not liquidatable");

        // 第2步：获取该资产的配置（清算阈值、罚金比例）
        (bool isEnabled, , , uint256 liqThreshold, uint256 liqPenalty) =
            collateralPool.assetConfigs(asset);
        require(isEnabled, "Liquidation: asset not enabled");

        // 第3步：获取用户债务和该资产抵押价值
        uint256 userDebt = collateralPool.userPositions(user).totalDebt;          // 用户总共欠多少
        uint256 collateralValue = collateralPool.getUserAssetValue(user, asset);   // 该资产抵押价值
        require(collateralValue > 0, "Liquidation: no collateral in this asset");

        // 第4步：计算本次清算多少债务（最多50%）
        uint256 maxRepayDebt = userDebt.mul(MAX_LIQUIDATION_RATIO).div(100);     // 最多清50%
        uint256 repayDebt = maxRepayDebt > 0 ? maxRepayDebt : userDebt;           // 取较小值

        // 第5步：计算清算者应得的抵押物数量（等值+罚金）
        uint256 assetPrice = priceOracle.getPrice(asset);                          // 资产单价
        uint256 baseCollateral = repayDebt.mul(PRICE_PRECISION).div(assetPrice);   // 等值抵押物
        uint256 penaltyAmount = baseCollateral.mul(liqPenalty).div(RATIO_PRECISION); // 罚金（额外奖励）
        uint256 totalCollateral = baseCollateral.add(penaltyAmount);               // 清算者总共拿走的

        // 第6步：清算者归还CCSD（从清算者账户转CCSD到本合约）
        bool transferSuccess = stableCoin.transferFrom(msg.sender, address(this), repayDebt);
        require(transferSuccess, "Liquidation: CCSD transfer failed");
        // 销毁这些CCSD（减少总供应量）
        stableCoin.burn(address(this), repayDebt);

        // 第7步：50%罚金注入储备池，剩余给清算者
        uint256 penaltyToReserve = penaltyAmount.mul(50).div(100);
        if (penaltyToReserve > 0) {
            bool reserveTransfer = IMockAsset(asset).transfer(feeReserve, penaltyToReserve);
            require(reserveTransfer, "Liquidation: penalty transfer failed");
        }

        // 第8步：调用抵押池扣减被清算用户的仓位
        // 抵押池内部会：扣减用户负债 + 扣减抵押物 + 把抵押物转给本合约
        collateralPool.liquidatePosition(user, asset, repayDebt, totalCollateral.sub(penaltyToReserve));

        emit PositionLiquidated(user, asset, msg.sender, repayDebt, totalCollateral, penaltyAmount);
    }

    // ========== 管理员函数 ==========

    // 设置储备池地址
    function setFeeReserve(address _feeReserve) external onlyOwner {
        require(_feeReserve != address(0), "Liquidation: invalid reserve");
        feeReserve = _feeReserve;
        emit FeeReserveSet(_feeReserve);
    }

    // 转移管理员权限
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Liquidation: invalid new owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}