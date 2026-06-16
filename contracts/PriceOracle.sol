// SPDX-License-Identifier: MIT
pragma solidity ^0.6.10;

// ==================== SafeMath 安全数学库 ====================
// PriceOracle 只需要加法和减法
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
}

// ==================== 价格预言机合约 ====================
/**
 * @title PriceOracle — 价格预言机
 * @dev  整个系统的"价格公告板"。
 *       管理员授权"喂价者"账户，喂价者定期把最新市场价格写到链上。
 *       其他合约（抵押池、清算、稳定模块）通过 getPrice() 查询资产价格。
 *
 *       价格精度说明：
 *       PRICE_PRECISION = 1e8（1后面8个0 = 100,000,000）
 *       例如 ETH = 3000 美元 → 存储值 = 3000 × 1e8 = 300,000,000,000
 *       例如 BTC = 60000 美元 → 存储值 = 60000 × 1e8 = 6,000,000,000,000
 *       为什么要乘以1e8？因为Solidity没有浮点数，用整数模拟小数精度。
 */
contract PriceOracle {
    using SafeMath for uint256;

    // ---- 核心数据 ----
    // 资产地址 → 美元价格（精度1e8），例如 assetPrices[ETH地址] = 300000000000 表示1ETH=3000美元
    mapping(address => uint256) public assetPrices;
    // 喂价者白名单：只有白名单地址才能更新价格
    mapping(address => bool) public feeders;
    address public owner;                // 合约管理员

    // ---- 事件 ----
    event PriceUpdated(address indexed asset, uint256 oldPrice, uint256 newPrice);
    event FeederSet(address indexed feeder, bool enabled);
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Oracle: only owner can call");
        _;
    }

    modifier onlyFeeder() {
        require(feeders[msg.sender], "Oracle: only feeder can call");
        _;
    }

    constructor() public {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ========== 管理员函数 ==========

    // 设置/取消喂价者权限：授权某个地址可以更新价格
    // 通常设为后端脚本的账户地址，由脚本自动定期更新
    function setFeeder(address feeder, bool enabled) external onlyOwner {
        feeders[feeder] = enabled;                 // true=授权，false=取消
        emit FeederSet(feeder, enabled);
    }

    // ========== 喂价者函数 ==========

    // 更新单个资产价格
    // @param asset 资产合约地址（哪个币）
    // @param price 美元价格 × 1e8（例如ETH=3000USD，则传入300000000000）
    // 注意：价格精度为1e8，意味着价格可以精确到小数点后8位
    function setPrice(address asset, uint256 price) external onlyFeeder {
        require(asset != address(0), "Oracle: invalid asset address"); // 资产地址不能为空
        require(price > 0, "Oracle: price must be positive");          // 价格必须为正

        uint256 oldPrice = assetPrices[asset];   // 记录旧价格（用于事件）
        assetPrices[asset] = price;              // 更新为新价格
        emit PriceUpdated(asset, oldPrice, price); // 发出价格更新事件
    }

    // 批量更新资产价格：一次更新多个资产，省gas费
    // @param assets  资产地址数组，如 [ETH地址, BTC地址]
    // @param prices  价格数组，一一对应，如 [300000000000, 6000000000000]
    function setBatchPrice(address[] calldata assets, uint256[] calldata prices) external onlyFeeder {
        require(assets.length == prices.length, "Oracle: length mismatch"); // 两个数组长度必须一致
        // 遍历数组，逐个调用 setPrice
        for (uint256 i = 0; i < assets.length; i = i.add(1)) {
            setPrice(assets[i], prices[i]);
        }
    }

    // ========== 查询函数（其他合约调用此函数获取价格） ==========

    // 获取资产美元价格
    // @param asset 资产地址
    // @return 价格（精度1e8），如果价格未设置会报错
    function getPrice(address asset) external view returns (uint256) {
        uint256 price = assetPrices[asset];
        require(price > 0, "Oracle: price not set");  // 价格必须已设置，否则报错（防止用0价格计算）
        return price;
    }

    // 转移管理员权限
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Oracle: invalid new owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}