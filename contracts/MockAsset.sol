// SPDX-License-Identifier: MIT
pragma solidity ^0.6.10;

// ==================== SafeMath 安全数学库 ====================
// 与 ChuangChainStable 中的一致，防止整数溢出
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

// ==================== 模拟抵押资产合约 ====================
/**
 * @title MockAsset — 模拟资产
 * @dev  测试用的"假币"，模拟真实世界的加密货币（如BTC、ETH）。
 *       每次部署可以创建一个不同名称的资产，比如：
 *       部署时传入("Mock BTC", "MBTC") → 模拟比特币
 *       部署时传入("Mock ETH", "METH") → 模拟以太坊
 *       这样做的好处：不需要真实代币就能测试整个稳定币系统
 */
contract MockAsset {
    using SafeMath for uint256;   // 让uint256可以使用 .add() .sub() 等安全方法

    // ---- 资产基本信息 ----
    string public name;                                    // 资产名称，部署时设定（如"Mock BTC"）
    string public symbol;                                  // 资产符号，部署时设定（如"MBTC"）
    uint8 public constant decimals = 18;                   // 小数位数18，与ETH一致
    uint256 public totalSupply;                            // 总发行量

    // ---- 账户数据 ----
    mapping(address => uint256) public balanceOf;          // 每个地址的余额
    mapping(address => mapping(address => uint256)) public allowance; // 授权额度
    address public owner;                                   // 管理员（部署者）

    // ---- 事件 ----
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "MockAsset: only owner can call");
        _;
    }

    // ---- 构造函数：部署时设定资产名称和符号 ----
    constructor(string memory _name, string memory _symbol) public {
        name = _name;                                            // 设定名称
        symbol = _symbol;                                        // 设定符号
        owner = msg.sender;                                      // 部署者成为管理员
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ========== 管理员函数 ==========

    // 管理员给测试账户发币：用于测试时给用户发放抵押资产
    // 类比：游戏里的GM给玩家发金币
    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "MockAsset: invalid to address");
        require(amount > 0, "MockAsset: amount must be positive");

        totalSupply = totalSupply.add(amount);                   // 总供应量增加
        balanceOf[to] = balanceOf[to].add(amount);               // 接收者余额增加
        emit Transfer(address(0), to, amount);                   // from=0 代表铸造
    }

    // ========== 标准ERC20转账（与CCSD相同） ==========

    // 普通转账
    function transfer(address to, uint256 amount) external returns (bool) {
        require(to != address(0), "MockAsset: invalid to address");
        require(balanceOf[msg.sender] >= amount, "MockAsset: insufficient balance");

        balanceOf[msg.sender] = balanceOf[msg.sender].sub(amount);
        balanceOf[to] = balanceOf[to].add(amount);
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    // 授权：我允许别人花我的币
    function approve(address spender, uint256 amount) external returns (bool) {
        require(spender != address(0), "MockAsset: invalid spender address");

        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    // 授权转账：被授权人代替我转账
    // 重要！这个函数被 CollateralPool.deposit() 调用
    // 用户抵押资产时，抵押池调用此函数把用户的资产转到池子里
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(from != address(0) && to != address(0), "MockAsset: invalid address");
        require(balanceOf[from] >= amount, "MockAsset: insufficient balance");
        require(allowance[from][msg.sender] >= amount, "MockAsset: insufficient allowance");

        allowance[from][msg.sender] = allowance[from][msg.sender].sub(amount);
        balanceOf[from] = balanceOf[from].sub(amount);
        balanceOf[to] = balanceOf[to].add(amount);
        emit Transfer(from, to, amount);
        return true;
    }

    // 转移管理员权限
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "MockAsset: invalid new owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}