// SPDX-License-Identifier: MIT
// 指定Solidity编译器版本：0.6.10及以上，但不低于0.7.0（^表示兼容）
pragma solidity ^0.6.10;

// ==================== SafeMath 安全数学库 ====================
// 作用：防止整数溢出漏洞（如 255+1=0）
// 因为 Solidity 0.6.10 的 uint256 不会自动检查溢出，所以需要这个库
library SafeMath {
    // 安全加法：a + b，如果结果小于a说明溢出了，直接报错
    function add(uint256 a, uint256 b) internal pure returns (uint256) {
        uint256 c = a + b;                       // 执行加法
        require(c >= a, "SafeMath: addition overflow");  // 结果必须 >= 原来的数，否则溢出
        return c;
    }
    // 安全减法：a - b（调用下面的带错误信息版本）
    function sub(uint256 a, uint256 b) internal pure returns (uint256) {
        return sub(a, b, "SafeMath: subtraction overflow");
    }
    // 安全减法（可自定义错误信息）：a - b，必须保证 a >= b
    function sub(uint256 a, uint256 b, string memory errorMessage) internal pure returns (uint256) {
        require(b <= a, errorMessage);           // 减数不能大于被减数
        uint256 c = a - b;
        return c;
    }
    // 安全乘法：a * b
    function mul(uint256 a, uint256 b) internal pure returns (uint256) {
        if (a == 0) return 0;                    // 乘0直接返回0
        uint256 c = a * b;
        require(c / a == b, "SafeMath: multiplication overflow"); // 反除验证：c/a必须等于b，否则溢出
        return c;
    }
    // 安全除法：a / b（调用下面版本）
    function div(uint256 a, uint256 b) internal pure returns (uint256) {
        return div(a, b, "SafeMath: division by zero");
    }
    // 安全除法（可自定义错误信息）：a / b，b不能为0
    function div(uint256 a, uint256 b, string memory errorMessage) internal pure returns (uint256) {
        require(b > 0, errorMessage);            // 除数不能为0，否则数学上无意义
        return a / b;
    }
}

// ==================== 创链稳定币主合约 ====================
/**
 * @title ChuangChainStable — 创链稳定币
 * @dev  这是系统发行的"货币"，锚定1美元。
 *       类比：央行发行的纸币，只有央行（授权合约）才能印钱和烧钱。
 *       普通用户之间可以自由转账。
 */
contract ChuangChainStable {
    using SafeMath for uint256;   // 让 uint256 类型可以直接用 .add() .sub() 等安全方法

    // ---- 代币基本信息（public 表示自动生成查询函数） ----
    string public constant name = "ChuangChainStable";   // 代币全称
    string public constant symbol = "CCSD";               // 代币符号，类似"USD"
    uint8 public constant decimals = 18;                   // 小数位数，18表示精确到小数点后18位（与ETH相同）
    uint256 public totalSupply;                            // 当前总发行量（一共有多少CCSD在外面流通）

    // ---- 账户数据 ----
    mapping(address => uint256) public balanceOf;          // 每个地址持有多少CCSD（地址 → 余额）
    mapping(address => mapping(address => uint256)) public allowance;
    // allowance 解释：allowance[张三][李四] = 100 表示"张三授权李四可以花张三的100个CCSD"
    // 两层映射：第一层是币的主人，第二层是被授权的人

    // ---- 权限控制 ----
    mapping(address => bool) public minters;               // 铸币者白名单：true=可以铸造/销毁，false=不行
    address public owner;                                   // 合约管理员地址

    // ---- 事件（Event）：记录到区块链日志，前端可以监听 ----
    event Transfer(address indexed from, address indexed to, uint256 value);
    // Transfer：转账事件，from=0地址时表示铸造（凭空产生），to=0地址时表示销毁
    event Approval(address indexed owner, address indexed spender, uint256 value);
    // Approval：授权事件，owner授权spender花多少钱
    event MinterSet(address indexed minter, bool enabled);
    // MinterSet：设置或取消某个地址的铸币权限
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);
    // OwnershipTransferred：管理员权限转移

    // ---- 权限修饰器（modifier）：在执行函数前先检查条件 ----
    modifier onlyOwner() {
        require(msg.sender == owner, "CCSD: only owner can call"); // 只有管理员能调用
        _;  // _ 表示"继续执行被修饰的函数体"
    }

    modifier onlyMinter() {
        require(minters[msg.sender], "CCSD: only minter can call"); // 只有铸币者能调用
        _;
    }

    // ---- 构造函数：合约部署时执行一次，之后永远不执行 ----
    constructor() public {
        owner = msg.sender;                                      // 部署者成为管理员
        emit OwnershipTransferred(address(0), msg.sender);       // 记录管理员转移事件（从0地址转移来）
    }

    // ========== 管理员函数 ==========

    // 转移管理员权限：把owner身份交给另一个地址
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "CCSD: invalid new owner"); // 新管理员不能是空地址
        emit OwnershipTransferred(owner, newOwner);                  // 记录事件
        owner = newOwner;                                             // 更新owner
    }

    // 设置/取消铸币权限：授权某个合约地址可以铸造或销毁CCSD
    // 例如：把 CollateralPool 的地址设为 minter，这样抵押池才能印钱
    function setMinter(address minter, bool enabled) external onlyOwner {
        minters[minter] = enabled;          // true=授权，false=取消授权
        emit MinterSet(minter, enabled);    // 记录事件
    }

    // ========== 铸币者专用函数 ==========

    // 铸造CCSD：凭空产生新的稳定币（只有授权铸币者可以调用）
    // 什么时候调用：用户抵押资产后，CollateralPool调用此函数给用户发CCSD
    // @param to     发给谁
    // @param amount 铸造多少
    function mint(address to, uint256 amount) external onlyMinter {
        require(to != address(0), "CCSD: invalid to address");       // 不能发给空地址
        require(amount > 0, "CCSD: amount must be positive");        // 数量必须大于0

        totalSupply = totalSupply.add(amount);                        // 总供应量增加
        balanceOf[to] = balanceOf[to].add(amount);                    // 接收者余额增加
        emit Transfer(address(0), to, amount);                        // 事件from=0，代表"铸造"
    }

    // 销毁CCSD：让稳定币凭空消失（只有授权铸币者可以调用）
    // 什么时候调用：用户归还CCSD赎回抵押物时，或稳定模块回购稳定币时
    // @param from   烧谁的币
    // @param amount 烧多少
    function burn(address from, uint256 amount) external onlyMinter {
        require(from != address(0), "CCSD: invalid from address");   // 不能烧空地址的
        require(amount > 0, "CCSD: amount must be positive");        // 数量必须大于0
        require(balanceOf[from] >= amount, "CCSD: insufficient balance"); // 余额要够

        balanceOf[from] = balanceOf[from].sub(amount);                // 扣减余额
        totalSupply = totalSupply.sub(amount);                        // 总供应量减少
        emit Transfer(from, address(0), amount);                      // 事件to=0，代表"销毁"
    }

    // ========== 标准ERC20转账（任何用户都可以调用） ==========

    // 普通转账：我转给你
    function transfer(address to, uint256 amount) external returns (bool) {
        require(to != address(0), "CCSD: invalid to address");           // 不能转给空地址
        require(balanceOf[msg.sender] >= amount, "CCSD: insufficient balance"); // 我余额要够

        balanceOf[msg.sender] = balanceOf[msg.sender].sub(amount);       // 我减
        balanceOf[to] = balanceOf[to].add(amount);                       // 你加
        emit Transfer(msg.sender, to, amount);                            // 记录转账事件
        return true;
    }

    // 授权：我允许李四花我最多amount个CCSD
    function approve(address spender, uint256 amount) external returns (bool) {
        require(spender != address(0), "CCSD: invalid spender address"); // 不能授权给空地址

        allowance[msg.sender][spender] = amount;                          // 记录授权额度
        emit Approval(msg.sender, spender, amount);                       // 记录授权事件
        return true;
    }

    // 授权转账：李四代替张三转账（前提：张三授权了李四）
    // 类比：张三允许李四最多花100块，李四现在帮张三转50块给王五
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(from != address(0) && to != address(0), "CCSD: invalid address");
        require(balanceOf[from] >= amount, "CCSD: insufficient balance");       // 被转账的人余额要够
        require(allowance[from][msg.sender] >= amount, "CCSD: insufficient allowance"); // 授权额度要够

        allowance[from][msg.sender] = allowance[from][msg.sender].sub(amount);  // 扣减授权额度
        balanceOf[from] = balanceOf[from].sub(amount);                           // from减
        balanceOf[to] = balanceOf[to].add(amount);                               // to加
        emit Transfer(from, to, amount);                                          // 记录转账事件
        return true;
    }
}