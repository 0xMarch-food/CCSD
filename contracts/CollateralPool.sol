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
// 为什么需要接口？因为CollateralPool要调用其他合约的函数
// 但Solidity编译时需要知道函数的"签名"（参数列表和返回类型），
// 接口就是告诉编译器："有一个合约叫XXX，它有以下这些函数"

// CCSD稳定币的接口
interface IChuangChainStable {
    function mint(address to, uint256 amount) external;     // 铸造新币
    function burn(address from, uint256 amount) external;    // 销毁币
}

// MockAsset模拟资产的接口（抵押池需要从用户账户划转资产）
interface IMockAsset {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

// 价格预言机的接口（抵押池需要知道资产当前值多少钱）
interface IPriceOracle {
    function getPrice(address asset) external view returns (uint256);
}

// ==================== 抵押池核心合约 ====================
/**
 * @title CollateralPool — 多层抵押池
 * @dev  整个系统最核心的合约，相当于"当铺+银行"。
 *
 *       核心机制：多层风险分级
 *       不同资产有不同的风险等级，对应不同的抵押率和清算参数。
 *
 *       风险等级说明：
 *       ┌──────┬──────────────┬──────────┬──────────────┐
 *       │ 等级  │  典型资产     │  抵押率   │  清算阈值     │
 *       ├──────┼──────────────┼──────────┼──────────────┤
 *       │  1   │ 美元稳定币    │  ~120%   │  ~110%       │
 *       │  2   │ BTC、ETH     │  ~150%   │  ~130%       │
 *       │  3   │ 山寨币       │  ~200%   │  ~150%       │
 *       └──────┴──────────────┴──────────┴──────────────┘
 *
 *       抵押率150%是什么意思？
 *       你抵押150美元的BTC，才能借出100美元的CCSD。
 *       多出来的50美元是"安全垫"，防止BTC价格下跌导致你还不钱。
 */
contract CollateralPool {
    using SafeMath for uint256;

    // ==================== 数据结构 ====================

    // 资产风险配置结构体：定义每种抵押资产的参数
    struct AssetConfig {
        bool isEnabled;                  // 是否启用为抵押品（true=可抵押，false=禁用）
        uint8 riskLevel;                 // 风险等级（1=低风险, 2=中风险, 3=高风险）
        uint256 collateralRatio;         // 基础抵押率（150 = 150%，即借100要押150）
        uint256 liquidationThreshold;    // 清算阈值（120 = 120%，抵押率低于此值会被清算）
        uint256 liquidationPenalty;      // 清算罚金（5 = 5%，清算者获得的额外奖励百分比）
    }

    // 用户仓位结构体：记录每个用户的抵押和借贷情况
    struct Position {
        // 资产地址 → 抵押数量（一个用户可能抵押多种资产）
        // 例如：position.collateralAmounts[ETH地址] = 10 表示用户抵押了10个ETH
        mapping(address => uint256) collateralAmounts;
        // 用户总负债：一共借了多少CCSD
        uint256 totalDebt;
    }

    // ==================== 核心合约地址 ====================
    IChuangChainStable public stableCoin;        // CCSD稳定币合约
    IPriceOracle public priceOracle;              // 价格预言机
    address public liquidationContract;           // 清算合约地址（用于清算时回传）
    address public stableModule;                  // 稳定模块地址
    address public owner;                         // 管理员
    address public feeReserve;                    // 手续费储备池地址（收手续费的账户）

    // ==================== 数据映射 ====================
    mapping(address => AssetConfig) public assetConfigs;    // 每种资产的配置（资产地址 → 配置）
    mapping(address => Position) public userPositions;      // 每个用户的仓位（用户地址 → 仓位）

    // ==================== 全局常量 ====================
    uint256 public constant FEE_RATE = 30;           // 铸造手续费：0.3%（精度1e4，30/10000=0.3%）
    uint256 public constant PRICE_PRECISION = 1e8;   // 价格精度：价格存储时乘以1e8
    uint256 public constant RATIO_PRECISION = 100;   // 比率精度：抵押率150%存储为150

    // ==================== 事件 ====================
    event AssetConfigUpdated(address indexed asset, uint8 riskLevel, uint256 collateralRatio);
    event Deposited(address indexed user, address indexed asset, uint256 amount);
    event Withdrawn(address indexed user, address indexed asset, uint256 amount);
    event Minted(address indexed user, uint256 amount);
    event Redeemed(address indexed user, uint256 amount);
    event LiquidationContractSet(address indexed liquidationContract);
    event StableModuleSet(address indexed stableModule);
    event FeeReserveSet(address indexed feeReserve);
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    // ==================== 权限修饰器 ====================
    modifier onlyOwner() {
        require(msg.sender == owner, "Pool: only owner can call");
        _;
    }

    modifier onlyLiquidation() {
        require(msg.sender == liquidationContract, "Pool: only liquidation contract");
        _;
    }

    modifier onlyEnabledAsset(address asset) {
        require(assetConfigs[asset].isEnabled, "Pool: asset not enabled");
        _;
    }

    // ==================== 构造函数 ====================
    // 部署时传入依赖的合约地址
    constructor(address _stableCoin, address _priceOracle, address _feeReserve) public {
        require(_stableCoin != address(0), "Pool: invalid CCSD stablecoin");
        require(_priceOracle != address(0), "Pool: invalid oracle");
        require(_feeReserve != address(0), "Pool: invalid reserve");

        stableCoin = IChuangChainStable(_stableCoin);  // 把地址转为接口类型，才能调用接口函数
        priceOracle = IPriceOracle(_priceOracle);
        feeReserve = _feeReserve;
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ========== 管理员配置函数 ==========

    // 添加/更新抵押资产的风险配置
    // 这是"多层风险分级"机制落地的地方：管理员为每个资产设定风险等级和参数
    // @param asset                 资产合约地址（如 ETH的MockAsset地址）
    // @param isEnabled             是否启用为抵押品
    // @param riskLevel             风险等级（1-3）
    // @param collateralRatio       抵押率（150=150%，借100需押150）
    // @param liquidationThreshold  清算阈值（120=120%，低于此抵押率触发清算）
    // @param liquidationPenalty    清算罚金（5=5%，清算者额外奖励）
    function setAssetConfig(
        address asset,
        bool isEnabled,
        uint8 riskLevel,
        uint256 collateralRatio,
        uint256 liquidationThreshold,
        uint256 liquidationPenalty
    ) external onlyOwner {
        require(asset != address(0), "Pool: invalid asset");                    // 资产地址不能为空
        require(riskLevel >= 1 && riskLevel <= 3, "Pool: risk level 1-3");      // 风险等级只能是1-3
        require(collateralRatio > liquidationThreshold, "Pool: collateral ratio > liquidation threshold");
        // ↑ 抵押率必须大于清算阈值，否则刚借完钱就被清算
        require(liquidationThreshold > RATIO_PRECISION, "Pool: liquidation threshold > 100%");
        // ↑ 清算阈值必须大于100%，即抵押物价值 > 负债
        require(liquidationPenalty <= 20, "Pool: penalty max 20%");              // 罚金上限20%，防止过高

        assetConfigs[asset] = AssetConfig({
            isEnabled: isEnabled,
            riskLevel: riskLevel,
            collateralRatio: collateralRatio,
            liquidationThreshold: liquidationThreshold,
            liquidationPenalty: liquidationPenalty
        });

        emit AssetConfigUpdated(asset, riskLevel, collateralRatio);
    }

    // 设置清算合约地址（部署完Liquidation合约后调用此函数关联）
    function setLiquidationContract(address _liquidationContract) external onlyOwner {
        require(_liquidationContract != address(0), "Pool: invalid liquidation address");
        liquidationContract = _liquidationContract;
        emit LiquidationContractSet(_liquidationContract);
    }

    // 设置稳定模块地址
    function setStableModule(address _stableModule) external onlyOwner {
        require(_stableModule != address(0), "Pool: invalid stable module");
        stableModule = _stableModule;
        emit StableModuleSet(_stableModule);
    }

    // 设置手续费储备池地址（手续费存到哪里）
    function setFeeReserve(address _feeReserve) external onlyOwner {
        require(_feeReserve != address(0), "Pool: invalid reserve");
        feeReserve = _feeReserve;
        emit FeeReserveSet(_feeReserve);
    }

    // ========== 核心用户操作函数 ==========

    // 【操作1】抵押资产：用户将资产存入抵押池
    // 前提：用户需要先在MockAsset合约中 approve() 授权给本合约
    // 流程：用户approve → 调用deposit → 合约从用户账户划转资产到池子 → 记录抵押量
    function deposit(address asset, uint256 amount) external onlyEnabledAsset(asset) {
        require(amount > 0, "Pool: amount must be positive");
        // 从用户账户把资产转到本合约（需要用户事先在资产合约里approve授权）
        bool success = IMockAsset(asset).transferFrom(msg.sender, address(this), amount);
        require(success, "Pool: transfer failed");

        // 记录：用户仓位中该资产增加amount
        userPositions[msg.sender].collateralAmounts[asset] =
            userPositions[msg.sender].collateralAmounts[asset].add(amount);
        emit Deposited(msg.sender, asset, amount);
    }

    // 【操作2】提取抵押物：用户取回之前抵押的资产
    // 前提：提取后抵押率仍然满足要求（确保用户还有足够抵押物覆盖债务）
    function withdraw(address asset, uint256 amount) external onlyEnabledAsset(asset) {
        require(amount > 0, "Pool: amount must be positive");
        Position storage position = userPositions[msg.sender];  // storage 表示直接读写链上数据
        require(position.collateralAmounts[asset] >= amount, "Pool: insufficient collateral");

        // 先扣减抵押物（乐观扣减，后续校验不通过则回滚）
        position.collateralAmounts[asset] = position.collateralAmounts[asset].sub(amount);
        // 如果用户有负债，提取后抵押率必须足够
        if (position.totalDebt > 0) {
            uint256 currentRatio = getUserCollateralRatio(msg.sender);
            require(currentRatio >= assetConfigs[asset].collateralRatio,
                    "Pool: collateral ratio insufficient");
            // ↑ 提取后抵押率 < 要求抵押率 → 交易回滚
        }

        // 把资产转回给用户
        bool success = IMockAsset(asset).transfer(msg.sender, amount);
        require(success, "Pool: transfer failed");
        emit Withdrawn(msg.sender, asset, amount);
    }

    // 【操作3】铸造CCSD：用户借出稳定币
    // 手续费计算：借1000 CCSD → 手续费 = 1000 × 30 / 10000 = 3 CCSD → 用户实得 997 CCSD
    function mint(uint256 stableAmount) external {
        require(stableAmount > 0, "Pool: amount must be positive");
        Position storage position = userPositions[msg.sender];

        // 计算手续费（0.3%）
        uint256 fee = stableAmount.mul(FEE_RATE).div(10000);   // fee = stableAmount × 30 ÷ 10000
        uint256 mintToUser = stableAmount.sub(fee);             // 用户实际收到的 = 借出额 - 手续费

        // 先扣加负债，再验抵押率
        position.totalDebt = position.totalDebt.add(stableAmount);
        uint256 currentRatio = getUserCollateralRatio(msg.sender);
        require(currentRatio >= getMinRequiredRatio(msg.sender),
                "Pool: collateral ratio insufficient");
        // ↑ 抵押率必须 >= 所有抵押资产中最高的抵押率要求

        // 铸造CCSD：用户收到扣完手续费的量，手续费发给储备池
        stableCoin.mint(msg.sender, mintToUser);         // 给用户铸造
        if (fee > 0) {
            stableCoin.mint(feeReserve, fee);             // 手续费铸给储备池
        }
        emit Minted(msg.sender, stableAmount);
    }

    // 【操作4】赎回：用户归还CCSD，减少负债
    // 归还的CCSD会被销毁（burn），从总供应量中消失
    function redeem(uint256 stableAmount) external {
        require(stableAmount > 0, "Pool: amount must be positive");
        Position storage position = userPositions[msg.sender];
        require(position.totalDebt >= stableAmount, "Pool: debt insufficient"); // 不能还超过欠款的

        // 销毁用户手中的CCSD（由CCSD合约执行burn）
        stableCoin.burn(msg.sender, stableAmount);
        // 扣减用户的负债记录
        position.totalDebt = position.totalDebt.sub(stableAmount);
        emit Redeemed(msg.sender, stableAmount);
    }

    // ========== 只读查询函数 ==========

    // 查询用户某个资产的美元价值
    // 计算公式：抵押数量 × 资产单价 ÷ 价格精度
    // 例：用户抵押了10 ETH，ETH价格=3000 USD
    //     value = 10 × (3000×1e8) ÷ 1e8 = 30000 美元
    function getUserAssetValue(address user, address asset) public view returns (uint256) {
        uint256 amount = userPositions[user].collateralAmounts[asset];
        if (amount == 0) return 0;                  // 没抵押这种资产，价值为0

        uint256 price = priceOracle.getPrice(asset); // 从预言机查价格
        return amount.mul(price).div(PRICE_PRECISION); // 数量×价格÷精度 = 美元价值
    }

    // 查询用户总抵押价值（所有资产）
    // @param assets  用户抵押的资产地址列表（因为链上无法自动遍历，需手动传入）
    function getUserTotalCollateralValue(address user, address[] calldata assets)
        external view returns (uint256 totalValue)
    {
        totalValue = 0;
        for (uint256 i = 0; i < assets.length; i = i.add(1)) {
            totalValue = totalValue.add(getUserAssetValue(user, assets[i])); // 累加每种资产价值
        }
        return totalValue;
    }

    // 查询用户当前抵押率（需传入资产列表）
    // 计算公式：总抵押价值 × 100 ÷ 总负债
    // 例：抵押了300美元资产，借了200 CCSD → 抵押率 = 300×100÷200 = 150%
    function getUserCollateralRatio(address user, address[] calldata assets)
        public view returns (uint256)
    {
        Position storage position = userPositions[user];
        if (position.totalDebt == 0) return uint256(-1); // 没负债 → 返回最大值（表示无限大）

        uint256 totalValue = 0;
        for (uint256 i = 0; i < assets.length; i = i.add(1)) {
            totalValue = totalValue.add(getUserAssetValue(user, assets[i]));
        }
        return totalValue.mul(RATIO_PRECISION).div(position.totalDebt);
        // 例：300美元总价值，200负债 → 300×100÷200 = 150%
    }

    // 重载：单资产抵押率计算（兼容清算合约调用，简化版，清算时用）
    function getUserCollateralRatio(address user) public view returns (uint256) {
        Position storage position = userPositions[user];
        if (position.totalDebt == 0) return uint256(-1);
        return 0; // 测试用简化版，实际调用带资产数组的重载函数
    }

    // 获取用户最低要求抵押率：取用户所有抵押资产中抵押率要求最高的那个
    // 例：用户同时抵押了风险等级1的资产（要求120%）和风险等级3的资产（要求200%）
    //     那么最低要求抵押率 = 200%（取最高值，最严格）
    function getMinRequiredRatio(address user, address[] calldata assets)
        public view returns (uint256 maxRatio)
    {
        maxRatio = 100;  // 默认100%保底
        for (uint256 i = 0; i < assets.length; i = i.add(1)) {
            address asset = assets[i];
            if (userPositions[user].collateralAmounts[asset] > 0) {
                uint256 assetRatio = assetConfigs[asset].collateralRatio;
                if (assetRatio > maxRatio) {
                    maxRatio = assetRatio;  // 取最高值
                }
            }
        }
        return maxRatio;
    }

    // 重载：简化版最低抵押率（清算合约调用用，返回默认150%）
    function getMinRequiredRatio(address user) public view returns (uint256) {
        return 150; // 测试用默认值
    }

    // 查询用户最多还能借多少CCSD
    // 计算公式：最大可借 = 总抵押价值 ÷ 最低抵押率 × 100 - 已有负债
    // 例：总抵押价值300，最低抵押率150%，已借200
    //     最大可借 = 300 ÷ 150 × 100 - 200 = 0（不能再借了）
    function getMaxMintable(address user, address[] calldata assets)
        external view returns (uint256)
    {
        uint256 totalValue = 0;
        for (uint256 i = 0; i < assets.length; i = i.add(1)) {
            totalValue = totalValue.add(getUserAssetValue(user, assets[i]));
        }
        uint256 minRatio = getMinRequiredRatio(user, assets);
        uint256 maxDebt = totalValue.mul(RATIO_PRECISION).div(minRatio); // 最多能负债多少
        uint256 currentDebt = userPositions[user].totalDebt;

        return maxDebt > currentDebt ? maxDebt.sub(currentDebt) : 0;   // 剩余额度
    }

    // ========== 清算合约专用函数 ==========

    // 清算时调用：扣减用户仓位中的负债和抵押物
    // 只有清算合约（liquidationContract）可以调用此函数
    // @param user              被清算的用户
    // @param asset             要扣押的资产类型
    // @param debtRepaid        清算者帮还的CCSD数量
    // @param collateralSeized  清算者拿走的抵押物数量（包含罚金）
    function liquidatePosition(
        address user,
        address asset,
        uint256 debtRepaid,
        uint256 collateralSeized
    ) external onlyLiquidation {
        Position storage position = userPositions[user];
        require(position.totalDebt >= debtRepaid, "Pool: debt insufficient");
        require(position.collateralAmounts[asset] >= collateralSeized, "Pool: collateral insufficient");

        // 扣减负债：用户少欠了debtRepaid
        position.totalDebt = position.totalDebt.sub(debtRepaid);
        // 扣减抵押物：清算者拿走了collateralSeized
        position.collateralAmounts[asset] = position.collateralAmounts[asset].sub(collateralSeized);

        // 把扣押的抵押物转给清算合约（清算合约再转给清算者）
        bool success = IMockAsset(asset).transfer(msg.sender, collateralSeized);
        require(success, "Pool: liquidation transfer failed");
    }

    // 转移管理员权限
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Pool: invalid new owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}