// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Falcon — global payouts & treasury for UAE businesses on Arc (Circle Stablecoin Commerce Stack).
/// @notice Tracks: Payouts (cross-border, native send), Invoices (SME escrow), Treasury (RWA bills),
///         Copilot (agentic credit) + DeFi (AMM swap/LP + yield vault with partial withdraw).
///         USDC = native (msg.value, 18 dec); EURC = ERC20 (6 dec). Testnet demo.
interface IERC20 { function transfer(address,uint256) external returns(bool); function transferFrom(address,address,uint256) external returns(bool); }

contract Falcon {
    // ---- Invoices (milestone escrow) :: state 0=open 1=settled 2=void ----
    struct Invoice { address payer; address payee; string memo; uint256 amount; uint8 state; }
    Invoice[] private invoices;
    event InvoiceRaised(uint256 indexed id, address indexed payer, address indexed payee, uint256 amount);
    event InvoiceSettled(uint256 indexed id); event InvoiceVoided(uint256 indexed id);

    function raiseInvoice(address payee, string calldata memo) external payable returns (uint256 id) {
        require(msg.value > 0 && payee != address(0), "bad");
        id = invoices.length; invoices.push(Invoice(msg.sender, payee, memo, msg.value, 0));
        emit InvoiceRaised(id, msg.sender, payee, msg.value);
    }
    function settleInvoice(uint256 id) external {
        Invoice storage v = invoices[id]; require(msg.sender == v.payer && v.state == 0, "no");
        v.state = 1; (bool ok,) = payable(v.payee).call{value: v.amount}(""); require(ok, "x"); emit InvoiceSettled(id);
    }
    function voidInvoice(uint256 id) external {
        Invoice storage v = invoices[id]; require(msg.sender == v.payee && v.state == 0, "no");
        v.state = 2; (bool ok,) = payable(v.payer).call{value: v.amount}(""); require(ok, "x"); emit InvoiceVoided(id);
    }
    function getInvoice(uint256 id) external view returns (Invoice memory) { return invoices[id]; }
    function invoiceTotal() external view returns (uint256) { return invoices.length; }

    // ---- Treasury (RWA tokenized bills) ----
    struct Bill { address issuer; string name; uint256 price; uint256 supply; uint256 sold; }
    Bill[] private bills;
    mapping(uint256 => mapping(address => uint256)) public unitsOf;
    event BillIssued(uint256 indexed id, address indexed issuer, string name);
    event BillSubscribed(uint256 indexed id, address indexed buyer, uint256 qty);

    function issueBill(string calldata name, uint256 price, uint256 supply) external returns (uint256 id) {
        require(price > 0 && supply > 0, "bad"); id = bills.length; bills.push(Bill(msg.sender, name, price, supply, 0)); emit BillIssued(id, msg.sender, name);
    }
    function subscribeBill(uint256 id, uint256 qty) external payable {
        Bill storage b = bills[id]; require(qty > 0 && b.sold + qty <= b.supply && msg.value == b.price * qty, "bad");
        b.sold += qty; unitsOf[id][msg.sender] += qty;
        (bool ok,) = payable(b.issuer).call{value: msg.value}(""); require(ok, "x"); emit BillSubscribed(id, msg.sender, qty);
    }
    function getBill(uint256 id) external view returns (Bill memory) { return bills[id]; }
    function billTotal() external view returns (uint256) { return bills.length; }

    // ---- Copilot (agentic credit) ----
    mapping(address => mapping(address => uint256)) public agentCredit; // provider => user => balance
    event AgentLoaded(address indexed provider, address indexed user, uint256 amount);
    event Metered(address indexed provider, address indexed user, uint256 amount, string memo);
    function loadAgent(address provider) external payable { require(msg.value > 0 && provider != address(0), "bad"); agentCredit[provider][msg.sender] += msg.value; emit AgentLoaded(provider, msg.sender, msg.value); }
    function meterCharge(address user, uint256 amount, string calldata memo) external {
        require(agentCredit[msg.sender][user] >= amount, "credit"); agentCredit[msg.sender][user] -= amount;
        (bool ok,) = payable(msg.sender).call{value: amount}(""); require(ok, "x"); emit Metered(msg.sender, user, amount, memo);
    }

    // ---- DeFi: AMM (USDC native / EURC erc20, x*y=k 0.3%) + yield vault (partial withdraw) ----
    IERC20 public immutable EURC; uint16 public constant FEE_BPS = 30;
    uint256 public rUsdc; uint256 public rEurc; uint256 public lpTotal; mapping(address => uint256) public lpOf;
    uint16 public constant EARN_APY_BPS = 550; // 5.5% APY (distinct per dapp)
    mapping(address => uint256) public earnPrincipal; mapping(address => uint256) private earnSince;
    constructor(address eurc) { EURC = IERC20(eurc); }

    function reserves() external view returns (uint256 usdc, uint256 eurc, uint256 lp) { return (rUsdc, rEurc, lpTotal); }
    function quote(bool u, uint256 a) public view returns (uint256) {
        if (a == 0) return 0; uint256 inF = a * (10000 - FEE_BPS) / 10000;
        if (u) { if (rUsdc == 0) return 0; return rEurc * inF / (rUsdc + inF); } else { if (rEurc == 0) return 0; return rUsdc * inF / (rEurc + inF); }
    }
    function swapUsdcToEurc(uint256 minOut) external payable returns (uint256 out) {
        require(msg.value > 0, "in"); out = quote(true, msg.value); require(out >= minOut && out > 0 && out <= rEurc, "slip");
        rUsdc += msg.value; rEurc -= out; require(EURC.transfer(msg.sender, out), "e");
    }
    function swapEurcToUsdc(uint256 amountIn, uint256 minOut) external returns (uint256 out) {
        require(amountIn > 0, "in"); out = quote(false, amountIn); require(out >= minOut && out > 0 && out <= rUsdc, "slip");
        require(EURC.transferFrom(msg.sender, address(this), amountIn), "e"); rEurc += amountIn; rUsdc -= out;
        (bool ok,) = payable(msg.sender).call{value: out}(""); require(ok, "x");
    }
    function addLiquidity(uint256 eurcAmt) external payable returns (uint256 minted) {
        require(msg.value > 0 && eurcAmt > 0, "bad"); require(EURC.transferFrom(msg.sender, address(this), eurcAmt), "e");
        if (lpTotal == 0) minted = msg.value; else { uint256 x = msg.value * lpTotal / rUsdc; uint256 y = eurcAmt * lpTotal / rEurc; minted = x < y ? x : y; }
        require(minted > 0, "lp"); rUsdc += msg.value; rEurc += eurcAmt; lpTotal += minted; lpOf[msg.sender] += minted;
    }
    function removeLiquidity(uint256 lp) external {
        require(lp > 0 && lpOf[msg.sender] >= lp, "lp"); uint256 u = rUsdc * lp / lpTotal; uint256 e = rEurc * lp / lpTotal;
        lpOf[msg.sender] -= lp; lpTotal -= lp; rUsdc -= u; rEurc -= e; require(EURC.transfer(msg.sender, e), "e");
        (bool ok,) = payable(msg.sender).call{value: u}(""); require(ok, "x");
    }
    function earnApyBps() external pure returns (uint256) { return EARN_APY_BPS; }
    function _pending(address u) internal view returns (uint256) { if (earnPrincipal[u] == 0) return 0; return earnPrincipal[u] * EARN_APY_BPS * (block.timestamp - earnSince[u]) / (10000 * 365 days); }
    function earnPending(address u) external view returns (uint256) { return _pending(u); }
    function earnBalanceOf(address u) external view returns (uint256) { return earnPrincipal[u] + _pending(u); }
    function earnDeposit() external payable { require(msg.value > 0, "in"); earnPrincipal[msg.sender] += _pending(msg.sender) + msg.value; earnSince[msg.sender] = block.timestamp; }
    /// @notice Partial withdraw — choose any amount up to principal + accrued interest; remainder keeps earning.
    function earnWithdraw(uint256 amount) external {
        uint256 p = earnPrincipal[msg.sender]; require(p > 0, "none"); uint256 tot = p + _pending(msg.sender);
        require(amount > 0 && amount <= tot, "amt"); earnPrincipal[msg.sender] = tot - amount; earnSince[msg.sender] = block.timestamp;
        (bool ok,) = payable(msg.sender).call{value: amount}(""); require(ok, "x");
    }
}
