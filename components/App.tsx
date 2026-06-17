"use client";
/* Falcon — global payouts & treasury for UAE businesses on Arc (Ignyte/Circle×Arc, dapp T-T2). All UI English.
   Sidebar layout (distinct from T-T1). 8 sections: Payouts(cross-border) · Invoices(SME escrow) · Treasury(RWA)
   · Copilot(agentic) · Bridge(App Kit/CCTP) · Convert(swap) · Pool(liquidity) · Yield(earn, partial withdraw).
   Bespoke code. Contract = Falcon.sol. USDC native, EURC ERC20 6dec. Network button = pill variant. */
import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect, useChainId, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt, useSendTransaction } from "wagmi";
import { parseEther, formatEther, parseUnits, formatUnits, isAddress } from "viem";
const FC = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const EURC = (process.env.NEXT_PUBLIC_EURC_ADDRESS || "0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a") as `0x${string}`;
const ED = Number(process.env.NEXT_PUBLIC_EURC_DECIMALS || "6");
const ARC = 5042002, HEX = "0x4CEF52";
const ABI = [
  { name: "raiseInvoice", type: "function", stateMutability: "payable", inputs: [{ name: "payee", type: "address" }, { name: "memo", type: "string" }], outputs: [{ type: "uint256" }] },
  { name: "settleInvoice", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "voidInvoice", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getInvoice", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "payer", type: "address" }, { name: "payee", type: "address" }, { name: "memo", type: "string" }, { name: "amount", type: "uint256" }, { name: "state", type: "uint8" }] }] },
  { name: "invoiceTotal", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "issueBill", type: "function", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }, { name: "price", type: "uint256" }, { name: "supply", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "subscribeBill", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }, { name: "qty", type: "uint256" }], outputs: [] },
  { name: "getBill", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "issuer", type: "address" }, { name: "name", type: "string" }, { name: "price", type: "uint256" }, { name: "supply", type: "uint256" }, { name: "sold", type: "uint256" }] }] },
  { name: "billTotal", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "loadAgent", type: "function", stateMutability: "payable", inputs: [{ name: "provider", type: "address" }], outputs: [] },
  { name: "meterCharge", type: "function", stateMutability: "nonpayable", inputs: [{ name: "user", type: "address" }, { name: "amount", type: "uint256" }, { name: "memo", type: "string" }], outputs: [] },
  { name: "agentCredit", type: "function", stateMutability: "view", inputs: [{ name: "p", type: "address" }, { name: "u", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "quote", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "bool" }, { name: "a", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "reserves", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "usdc", type: "uint256" }, { name: "eurc", type: "uint256" }, { name: "lp", type: "uint256" }] },
  { name: "lpOf", type: "function", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "swapUsdcToEurc", type: "function", stateMutability: "payable", inputs: [{ name: "minOut", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "swapEurcToUsdc", type: "function", stateMutability: "nonpayable", inputs: [{ name: "amountIn", type: "uint256" }, { name: "minOut", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "addLiquidity", type: "function", stateMutability: "payable", inputs: [{ name: "eurcAmt", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "removeLiquidity", type: "function", stateMutability: "nonpayable", inputs: [{ name: "lp", type: "uint256" }], outputs: [] },
  { name: "earnDeposit", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "earnWithdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  { name: "earnBalanceOf", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "earnApyBps", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const ERC = [
  { name: "allowance", type: "function", stateMutability: "view", inputs: [{ name: "o", type: "address" }, { name: "s", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "approve", type: "function", stateMutability: "nonpayable", inputs: [{ name: "s", type: "address" }, { name: "a", type: "uint256" }], outputs: [{ type: "bool" }] },
  { name: "balanceOf", type: "function", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
] as const;
const cut = (a?: string) => a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
const usd = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const COR = [{ c: "🇵🇭", n: "Philippines" }, { c: "🇮🇳", n: "India" }, { c: "🇳🇬", n: "Nigeria" }, { c: "🇵🇰", n: "Pakistan" }, { c: "🇪🇬", n: "Egypt" }];
const IST = ["● open", "● settled", "● void"];
const DEST = ["Base Sepolia", "Ethereum Sepolia", "Avalanche Fuji"];
const DID: Record<string, string> = { "Base Sepolia": "Base_Sepolia", "Ethereum Sepolia": "Ethereum_Sepolia", "Avalanche Fuji": "Avalanche_Fuji" };
const DP: Record<string, any> = {
  "Base Sepolia": { chainId: "0x14a34", chainName: "Base Sepolia", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://sepolia.base.org"], blockExplorerUrls: ["https://sepolia.basescan.org"] },
  "Ethereum Sepolia": { chainId: "0xaa36a7", chainName: "Ethereum Sepolia", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"], blockExplorerUrls: ["https://sepolia.etherscan.io"] },
  "Avalanche Fuji": { chainId: "0xa869", chainName: "Avalanche Fuji", nativeCurrency: { name: "AVAX", symbol: "AVAX", decimals: 18 }, rpcUrls: ["https://api.avax-test.network/ext/bc/C/rpc"], blockExplorerUrls: ["https://testnet.snowtrace.io"] },
};
const NAV: [string, string, string][] = [["payouts", "💵", "Payouts"], ["invoices", "🧾", "Invoices"], ["treasury", "🏛️", "Treasury"], ["copilot", "🤖", "Copilot"], ["bridge", "🌉", "Bridge"], ["convert", "⇄", "Convert"], ["pool", "💧", "Pool"], ["yield", "📈", "Yield"]];
async function toArc() { const e = (window as any).ethereum; if (!e) return; try { await e.request({ method: "wallet_addEthereumChain", params: [{ chainId: HEX, chainName: "Arc Testnet", nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 }, rpcUrls: ["https://rpc.testnet.arc.network"], blockExplorerUrls: ["https://testnet.arcscan.app"] }] }); } catch { try { await e.request({ method: "wallet_switchEthereumChain", params: [{ chainId: HEX }] }); } catch {} } }
const CSS = `
.fc{--bg:#070d18;--side:#0a1426;--card:#0f1a30;--card2:#15233f;--bd:#1a2742;--bd2:#27395e;--mut:#7c8bb0;--txt:#e8eefb;--cy:#22d3ee;--cy2:#67e8f9;--up:#34d399;min-height:100vh;background:var(--bg);color:var(--txt);font-family:'Space Grotesk','Segoe UI',system-ui,sans-serif;display:flex}
.fc *{box-sizing:border-box}.fc a{color:var(--cy2);text-decoration:none}.fc .mono{font-family:ui-monospace,monospace}
.fc .side{width:190px;flex-shrink:0;background:var(--side);border-right:1px solid var(--bd);min-height:100vh;padding:16px 12px;display:flex;flex-direction:column;gap:3px}
.fc .brand{display:flex;align-items:center;gap:9px;font-weight:800;font-size:16px;padding:4px 8px 14px}
.fc .mk{width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#22d3ee,#3b82f6);color:#04212a;display:grid;place-items:center;font-size:16px}
.fc .nav{display:flex;align-items:center;gap:9px;width:100%;text-align:left;border:0;background:none;color:var(--mut);font:inherit;font-weight:600;font-size:13px;padding:10px 12px;border-radius:9px;cursor:pointer}
.fc .nav:hover{background:rgba(255,255,255,.03);color:var(--txt)}.fc .nav.on{background:#13233f;color:var(--cy2)}
.fc .main{flex:1;min-width:0;padding:18px 26px 50px}
.fc .top{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.fc .btn{border:0;border-radius:9px;font:inherit;font-weight:700;cursor:pointer;padding:9px 15px;transition:.15s}.fc .btn:disabled{opacity:.5;cursor:not-allowed}
.fc .pri{background:var(--cy);color:#04212a}.fc .pri:hover:not(:disabled){background:var(--cy2)}.fc .gho{background:var(--card2);color:var(--txt);border:1px solid var(--bd2)}
.fc .wpill{background:rgba(244,63,94,.14);color:#fb7185;border:1px solid rgba(244,63,94,.3);border-radius:99px;font-size:12px;font-weight:700;padding:7px 13px;cursor:pointer}
.fc h1{font-size:22px;font-weight:800;margin:0}
.fc .sub{font-size:12px;color:var(--mut)}
.fc .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:14px}
.fc .stat{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:14px}
.fc .l{font-size:12px;color:var(--mut)}.fc .v{font-size:23px;font-weight:800;margin-top:3px}
.fc .grid{display:grid;grid-template-columns:1fr 320px;gap:14px;align-items:start}
.fc .card{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:16px}
.fc .row{background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:12px 15px;display:flex;align-items:center;gap:12px;margin-bottom:8px}
.fc label{display:block;font-size:11px;color:var(--mut);margin:8px 0 5px;text-transform:uppercase;letter-spacing:.04em}
.fc input,.fc select{width:100%;background:var(--bg);border:1px solid var(--bd2);border-radius:9px;padding:10px 12px;font:inherit;font-size:14px;color:var(--txt);outline:none}.fc input:focus,.fc select:focus{border-color:var(--cy)}
.fc .out{background:linear-gradient(135deg,#0e7490,#22d3ee);color:#04212a;border-radius:12px;padding:13px;margin:10px 0}
.fc .grid3{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.fc .menu{position:absolute;right:0;top:116%;background:var(--card2);border:1px solid var(--bd2);border-radius:10px;padding:6px;min-width:180px;z-index:30;box-shadow:0 14px 34px rgba(0,0,0,.5)}
.fc .menu button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--txt);font:inherit;font-weight:600;font-size:13px;padding:8px 11px;border-radius:7px;cursor:pointer}.fc .menu button:hover{background:rgba(255,255,255,.05)}
@media(max-width:840px){.fc{flex-direction:column}.fc .side{width:100%;min-height:auto;flex-direction:row;flex-wrap:wrap}.fc .grid,.fc .stats{grid-template-columns:1fr}}
`;
function Inv({ id, me, busy, w }: { id: bigint; me?: string; busy: boolean; w: (fn: string, a: any[]) => void }) {
  const { data } = useReadContract({ address: FC, abi: ABI, functionName: "getInvoice", args: [id] });
  if (!data) return null; const x = data as any; const isPayer = me?.toLowerCase() === x.payer.toLowerCase(); const isPayee = me?.toLowerCase() === x.payee.toLowerCase();
  const col = ["#fbbf24", "#34d399", "#94a3b8"][x.state] || "#fbbf24";
  return (
    <div className="row">
      <div style={{ width: 34, height: 34, borderRadius: 9, background: "rgba(34,211,238,.13)", display: "grid", placeItems: "center" }}>🧾</div>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700 }}>{x.memo || `Invoice #${id}`}</div><div className="mono" style={{ fontSize: 11, color: "var(--mut)" }}>${usd(x.amount)} · {cut(x.payer)}→{cut(x.payee)}</div></div>
      <span style={{ fontSize: 11, color: col }}>{IST[x.state]}</span>
      {x.state === 0 && isPayer && <button className="btn pri" style={{ padding: "6px 11px", fontSize: 12 }} disabled={busy} onClick={() => w("settleInvoice", [id])}>Settle</button>}
      {x.state === 0 && isPayee && <button className="btn gho" style={{ padding: "6px 11px", fontSize: 12 }} disabled={busy} onClick={() => w("voidInvoice", [id])}>Void</button>}
    </div>
  );
}
function BillCard({ id, busy, sub }: { id: bigint; busy: boolean; sub: (id: bigint, qty: bigint, v: bigint) => void }) {
  const { data } = useReadContract({ address: FC, abi: ABI, functionName: "getBill", args: [id] });
  const [q, setQ] = useState("1"); if (!data) return null; const x = data as any;
  const left = Number(x.supply) - Number(x.sold); const pct = Number(x.supply) > 0 ? Math.round(Number(x.sold) / Number(x.supply) * 100) : 0;
  return (
    <div className="card">
      <div style={{ fontWeight: 700 }}>{x.name || `Bill #${id}`}</div>
      <div className="mono" style={{ fontSize: 11.5, color: "var(--mut)", margin: "3px 0 8px" }}>${usd(x.price)}/unit · {left} left</div>
      <div style={{ height: 6, background: "var(--bd)", borderRadius: 99 }}><div style={{ width: pct + "%", height: "100%", background: "var(--cy)", borderRadius: 99 }} /></div>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}><input value={q} onChange={e => setQ(e.target.value)} type="number" style={{ width: 70 }} /><button className="btn pri" style={{ flex: 1 }} disabled={busy || !(Number(q) > 0) || left <= 0} onClick={() => sub(id, BigInt(q || "0"), x.price * BigInt(q || "0"))}>{left <= 0 ? "Sold out" : `Subscribe $${usd(x.price * BigInt(q || "0"))}`}</button></div>
    </div>
  );
}
export default function App() {
  const { address, isConnected } = useAccount(); const net = useChainId();
  const { connectors, connect } = useConnect(); const { disconnect } = useDisconnect();
  const [pop, setPop] = useState(false); const [tab, setTab] = useState("payouts");
  const [pay, setPay] = useState({ to: "", amount: "", cor: "Philippines" });
  const [inv, setInv] = useState({ payee: "", memo: "", amount: "" });
  const [nb, setNb] = useState({ name: "", price: "", supply: "" });
  const [ag, setAg] = useState({ provider: "", amount: "" }); const [mc, setMc] = useState({ user: "", amount: "", memo: "Payroll run" });
  const [u2e, setU2e] = useState(true); const [samt, setSamt] = useState("");
  const [addU, setAddU] = useState(""); const [addE, setAddE] = useState(""); const [rmLp, setRmLp] = useState("");
  const [edep, setEdep] = useState(""); const [ewd, setEwd] = useState("");
  const [br, setBr] = useState({ to: "", amount: "", chain: "Base Sepolia" }); const [bst, setBst] = useState(""); const [ubBal, setUbBal] = useState<string | null>(null); const [ubDep, setUbDep] = useState(""); const [ubBusy, setUbBusy] = useState(false);
  const tx = useWriteContract(); const rcpt = useWaitForTransactionReceipt({ hash: tx.data, query: { enabled: !!tx.data } });
  const send = useSendTransaction(); const srcpt = useWaitForTransactionReceipt({ hash: send.data, query: { enabled: !!send.data } });
  const busy = tx.isPending || rcpt.isLoading; const sbusy = send.isPending || srcpt.isLoading;
  const it = useReadContract({ address: FC, abi: ABI, functionName: "invoiceTotal" });
  const bt = useReadContract({ address: FC, abi: ABI, functionName: "billTotal" });
  const acr = useReadContract({ address: FC, abi: ABI, functionName: "agentCredit", args: address && isAddress(ag.provider) ? [ag.provider as `0x${string}`, address] : undefined, query: { enabled: !!address && isAddress(ag.provider) } });
  const res = useReadContract({ address: FC, abi: ABI, functionName: "reserves", query: { refetchInterval: 9000 } });
  const lp = useReadContract({ address: FC, abi: ABI, functionName: "lpOf", args: address ? [address] : undefined, query: { enabled: !!address } });
  const apy = useReadContract({ address: FC, abi: ABI, functionName: "earnApyBps" });
  const ebal = useReadContract({ address: FC, abi: ABI, functionName: "earnBalanceOf", args: address ? [address] : undefined, query: { enabled: !!address } });
  const alw = useReadContract({ address: EURC, abi: ERC, functionName: "allowance", args: address ? [address, FC] : undefined, query: { enabled: !!address } });
  const natBal = useBalance({ address, query: { enabled: !!address } });
  const eurcBal = useReadContract({ address: EURC, abi: ERC, functionName: "balanceOf", args: address ? [address] : undefined, query: { enabled: !!address } });
  const [wchain, setWchain] = useState<string | null>(null);
  useEffect(() => { const e = (window as any).ethereum; if (!e) return; e.request({ method: "eth_chainId" }).then((c: string) => setWchain(c)).catch(() => {}); const h = (c: string) => setWchain(c); e.on?.("chainChanged", h); return () => e.removeListener?.("chainChanged", h); }, []);
  const inUnits = u2e ? (() => { try { return parseEther(samt || "0"); } catch { return 0n; } })() : (() => { try { return parseUnits(samt || "0", ED); } catch { return 0n; } })();
  const out = useReadContract({ address: FC, abi: ABI, functionName: "quote", args: [u2e, inUnits], query: { enabled: inUnits > 0n } });
  useEffect(() => { if (rcpt.isSuccess) { tx.reset(); setInv({ payee: "", memo: "", amount: "" }); setNb({ name: "", price: "", supply: "" }); setAg({ provider: "", amount: "" }); setMc({ user: "", amount: "", memo: "Payroll run" }); setSamt(""); setAddU(""); setAddE(""); setRmLp(""); setEdep(""); setEwd(""); it.refetch(); bt.refetch(); res.refetch(); lp.refetch(); ebal.refetch(); alw.refetch(); } }, [rcpt.isSuccess]); // eslint-disable-line
  useEffect(() => { if (srcpt.isSuccess) { send.reset(); setPay(p => ({ ...p, to: "", amount: "" })); } }, [srcpt.isSuccess]); // eslint-disable-line
  useEffect(() => { if (tab === "bridge" && address) loadUb(); }, [tab, address]); // eslint-disable-line
  const wrong = (isConnected && net !== ARC) || (wchain !== null && wchain.toLowerCase() !== HEX.toLowerCase());
  const w = (fn: string, a: any[], v?: bigint) => tx.writeContract({ address: FC, abi: ABI, functionName: fn as any, args: a, value: v });
  const r = res.data as readonly [bigint, bigint, bigint] | undefined;
  const outFmt = out.data === undefined ? "0" : u2e ? Number(formatUnits(out.data as bigint, ED)).toLocaleString(undefined, { maximumFractionDigits: 4 }) : Number(formatEther(out.data as bigint)).toLocaleString(undefined, { maximumFractionDigits: 4 });
  const minOut = out.data === undefined ? 0n : (out.data as bigint) * 99n / 100n;
  const swapNeedApprove = !u2e && inUnits > 0n && (alw.data === undefined || (alw.data as bigint) < inUnits);
  const addE_u = (() => { try { return parseUnits(addE || "0", ED); } catch { return 0n; } })();
  const addNeedApprove = addE_u > 0n && (alw.data === undefined || (alw.data as bigint) < addE_u);
  const apyPct = apy.data === undefined ? "—" : (Number(apy.data) / 100).toFixed(1);
  const swapBal = u2e ? (natBal.data ? Number(formatEther(natBal.data.value)) : 0) : (eurcBal.data !== undefined ? Number(formatUnits(eurcBal.data as bigint, ED)) : 0);
  const nInv = it.data !== undefined ? Number(it.data) : 0; const nBill = bt.data !== undefined ? Number(bt.data) : 0;
  function doSwap() { if (swapNeedApprove) return tx.writeContract({ address: EURC, abi: ERC, functionName: "approve", args: [FC, inUnits] }); if (u2e) w("swapUsdcToEurc", [minOut], inUnits); else w("swapEurcToUsdc", [inUnits, minOut]); }
  function doAdd() { if (addNeedApprove) return tx.writeContract({ address: EURC, abi: ERC, functionName: "approve", args: [FC, addE_u] }); w("addLiquidity", [addE_u], (() => { try { return parseEther(addU || "0"); } catch { return 0n; } })()); }
  async function loadUb() { if (!address) return; setUbBusy(true); try { const { createUnifiedBalanceKitContext, getBalances } = await import("@circle-fin/unified-balance-kit"); const ctx = createUnifiedBalanceKitContext(); const res2: any = await getBalances(ctx as any, { token: "USDC", sources: { address, chains: ["Arc_Testnet"] }, includePending: true } as any); setUbBal(res2?.totalConfirmedBalance ?? "0"); } catch (e: any) { setBst("Balance: " + (e?.shortMessage || e?.message || "App Kit unavailable")); } finally { setUbBusy(false); } }
  async function depositUb() { if (!(Number(ubDep) > 0)) return; setUbBusy(true); setBst("Depositing to unified balance…"); try { const p = (window as any).ethereum; const { createViemAdapterFromProvider } = await import("@circle-fin/adapter-viem-v2"); const { createUnifiedBalanceKitContext, deposit: ubD } = await import("@circle-fin/unified-balance-kit"); const adapter: any = await createViemAdapterFromProvider({ provider: p } as any); const ctx = createUnifiedBalanceKitContext(); await ubD(ctx as any, { from: { adapter, chain: "Arc_Testnet" }, token: "USDC", amount: ubDep } as any); setBst("✓ Deposited to unified balance"); setUbDep(""); for (let i = 0; i < 4; i++) { await new Promise(r2 => setTimeout(r2, 5000)); await loadUb(); } } catch (e: any) { setBst("Deposit: " + (e?.shortMessage || e?.message || "failed")); } finally { setUbBusy(false); } }
  async function doBridge() {
    if (!isAddress(br.to) || !(Number(br.amount) > 0)) return; setBst("Bridging via Circle CCTP / App Kit…");
    try {
      const p = (window as any).ethereum;
      try { await p.request({ method: "wallet_addEthereumChain", params: [DP[br.chain]] }); } catch {}
      try { await p.request({ method: "wallet_addEthereumChain", params: [{ chainId: HEX, chainName: "Arc Testnet", nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 }, rpcUrls: ["https://rpc.testnet.arc.network"], blockExplorerUrls: ["https://testnet.arcscan.app"] }] }); } catch {}
      const { createViemAdapterFromProvider } = await import("@circle-fin/adapter-viem-v2");
      const { createUnifiedBalanceKitContext, spend } = await import("@circle-fin/unified-balance-kit");
      const adapter: any = await createViemAdapterFromProvider({ provider: p } as any); const ctx = createUnifiedBalanceKitContext();
      await spend(ctx as any, { from: { adapter }, to: { adapter, chain: DID[br.chain] || "Base_Sepolia", recipientAddress: br.to, useForwarder: false }, token: "USDC", amount: br.amount } as any);
      setBst(`✓ Bridged to ${br.chain} via Circle CCTP`); setBr(b => ({ ...b, to: "", amount: "" }));
    } catch (e: any) { setBst("Bridge: " + (e?.shortMessage || e?.message || "App Kit unavailable")); }
  }
  const head: Record<string, [string, string]> = { payouts: ["Pay your global team", "Cross-border payouts settled in USDC on Arc"], invoices: ["Invoices in escrow", "Milestone settlement for SME suppliers"], treasury: ["Tokenized treasury", "Fractional bills / receivables (RWA)"], copilot: ["Payroll copilot", "Agent auto-runs payouts (Nanopayments)"], bridge: ["Bridge USDC", "Cross-chain via Circle CCTP / App Kit"], convert: ["Convert", "USDC ⇄ EURC on-chain AMM"], pool: ["Liquidity", "Provide USDC/EURC, earn fees"], yield: ["Yield", "Earn on idle treasury · partial withdraw"] };
  return (
    <div className="fc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <aside className="side">
        <div className="brand"><span className="mk">🦅</span>Falcon</div>
        {NAV.map(([t, ic, l], i) => <><button key={t} className={"nav" + (tab === t ? " on" : "")} onClick={() => setTab(t)}><span>{ic}</span>{l}</button>{i === 3 && <div key={t + "d"} style={{ borderTop: "1px solid var(--bd)", margin: "6px 4px" }} />}</>)}
        <div style={{ flex: 1 }} />
        <div style={{ fontSize: 11, color: "var(--mut)", padding: "0 8px" }}>Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer">Arc</a> · USDC · Circle</div>
      </aside>
      <main className="main">
        <div className="top">
          <div><h1>{head[tab][0]}</h1><div className="sub">{head[tab][1]}</div></div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
            {wrong && <button className="wpill" onClick={toArc}>● Wrong network — switch to Arc</button>}
            <div style={{ position: "relative" }}><button className="btn pri" onClick={() => setPop(p => !p)}>{isConnected ? cut(address) : "Connect"}</button>
              {pop && <div className="menu">{isConnected ? <button onClick={() => { disconnect(); setPop(false); }} style={{ color: "#fb7185" }}>Disconnect</button> : connectors.map(c => <button key={c.uid} onClick={() => { connect({ connector: c }); setPop(false); }}>{c.name}</button>)}</div>}</div>
          </div>
        </div>

        {tab === "payouts" && <>
          <div className="stats"><div className="stat"><div className="l">Currency</div><div className="v">USDC</div></div><div className="stat"><div className="l">Avg fee</div><div className="v" style={{ color: "var(--up)" }}>$0.01</div></div><div className="stat"><div className="l">Settlement</div><div className="v" style={{ color: "var(--cy2)" }}>real-time</div></div></div>
          <div className="grid">
            <div className="card"><div style={{ fontWeight: 700, marginBottom: 8 }}>Corridors</div>{COR.map(c => <div key={c.n} className="row" style={{ cursor: "pointer", borderColor: pay.cor === c.n ? "var(--cy)" : "var(--bd)" }} onClick={() => setPay(p => ({ ...p, cor: c.n }))}><span style={{ fontSize: 22 }}>{c.c}</span><span style={{ flex: 1, fontWeight: 600 }}>{c.n}</span><span style={{ fontSize: 11, color: "var(--mut)" }}>USDC</span></div>)}<div style={{ fontSize: 11, color: "var(--mut)", marginTop: 6 }}>Cross-chain via CCTP / Bridge Kit · FX via StableFX</div></div>
            <div className="card"><div style={{ fontWeight: 800, marginBottom: 6 }}>New payout · {pay.cor}</div>
              <label>Contractor address</label><input value={pay.to} onChange={e => setPay(p => ({ ...p, to: e.target.value }))} placeholder="0x…" style={{ fontFamily: "ui-monospace" }} />
              <label>Amount (USDC)</label><input value={pay.amount} onChange={e => setPay(p => ({ ...p, amount: e.target.value }))} type="number" placeholder="0.00" />
              <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || sbusy || !isAddress(pay.to) || !(Number(pay.amount) > 0)} onClick={() => send.sendTransaction({ to: pay.to as `0x${string}`, value: parseEther(pay.amount || "0") })}>{sbusy ? "Settling…" : "Pay · settle USDC"}</button>
              {srcpt.isSuccess && <div style={{ fontSize: 12, color: "var(--up)", textAlign: "center", marginTop: 8 }}>✓ Paid on Arc</div>}
            </div>
          </div>
        </>}

        {tab === "invoices" && <div className="grid">
          <div><div style={{ fontWeight: 700, marginBottom: 8 }}>Invoices <span style={{ fontSize: 11, color: "var(--mut)" }}>· {nInv}</span></div>{nInv > 0 ? Array.from({ length: nInv }, (_, i) => BigInt(nInv - 1 - i)).map(id => <Inv key={id.toString()} id={id} me={address} busy={busy} w={w} />) : <div style={{ color: "var(--mut)", padding: "20px 0" }}>No invoices yet.</div>}</div>
          <div className="card"><div style={{ fontWeight: 800, marginBottom: 6 }}>Raise invoice (escrow)</div>
            <label>Supplier (payee)</label><input value={inv.payee} onChange={e => setInv(s => ({ ...s, payee: e.target.value }))} placeholder="0x…" style={{ fontFamily: "ui-monospace" }} />
            <label>Memo</label><input value={inv.memo} onChange={e => setInv(s => ({ ...s, memo: e.target.value }))} placeholder="PO-104 · 30% milestone" />
            <label>Amount (USDC)</label><input value={inv.amount} onChange={e => setInv(s => ({ ...s, amount: e.target.value }))} type="number" placeholder="0.00" />
            <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || busy || !isAddress(inv.payee) || !(Number(inv.amount) > 0)} onClick={() => w("raiseInvoice", [inv.payee as `0x${string}`, inv.memo], parseEther(inv.amount || "0"))}>{busy ? "…" : "Fund invoice"}</button>
          </div>
        </div>}

        {tab === "treasury" && <div className="grid">
          <div className="grid3">{nBill > 0 ? Array.from({ length: nBill }, (_, i) => BigInt(nBill - 1 - i)).map(id => <BillCard key={id.toString()} id={id} busy={busy} sub={(id, q, v) => w("subscribeBill", [id, q], v)} />) : <div style={{ color: "var(--mut)", padding: "20px 0" }}>No bills issued yet.</div>}</div>
          <div className="card"><div style={{ fontWeight: 800, marginBottom: 6 }}>Issue a bill (RWA)</div>
            <div style={{ fontSize: 12, color: "var(--mut)", marginBottom: 6 }}>Tokenize a treasury bill / receivable into units. Idle proceeds can route to USYC yield (concept).</div>
            <label>Bill name</label><input value={nb.name} onChange={e => setNb(s => ({ ...s, name: e.target.value }))} placeholder="UAE 90-day T-bill" />
            <label>Price / unit (USDC)</label><input value={nb.price} onChange={e => setNb(s => ({ ...s, price: e.target.value }))} type="number" placeholder="100" />
            <label>Total units</label><input value={nb.supply} onChange={e => setNb(s => ({ ...s, supply: e.target.value }))} type="number" placeholder="500" />
            <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || busy || !nb.name || !(Number(nb.price) > 0) || !(Number(nb.supply) > 0)} onClick={() => w("issueBill", [nb.name, parseEther(nb.price || "0"), BigInt(nb.supply || "0")])}>{busy ? "…" : "Issue bill"}</button>
          </div>
        </div>}

        {tab === "copilot" && <div className="grid">
          <div className="card"><div style={{ fontWeight: 800, marginBottom: 6 }}>Fund payroll copilot</div>
            <div style={{ fontSize: 12, color: "var(--mut)", marginBottom: 6 }}>Budget an agent that runs scheduled payouts within limits — gas-free sub-cent via Circle Nanopayments (x402).</div>
            <label>Agent / provider</label><input value={ag.provider} onChange={e => setAg(s => ({ ...s, provider: e.target.value }))} placeholder="0x…" style={{ fontFamily: "ui-monospace" }} />
            {isAddress(ag.provider) && acr.data !== undefined && <div style={{ fontSize: 12.5, color: "var(--mut)", margin: "6px 0" }}>Budget: <b style={{ color: "var(--cy2)" }}>${usd(acr.data as bigint)}</b></div>}
            <label>Budget (USDC)</label><input value={ag.amount} onChange={e => setAg(s => ({ ...s, amount: e.target.value }))} type="number" placeholder="0.00" />
            <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || busy || !isAddress(ag.provider) || !(Number(ag.amount) > 0)} onClick={() => w("loadAgent", [ag.provider as `0x${string}`], parseEther(ag.amount || "0"))}>{busy ? "…" : "Fund copilot 🤖"}</button></div>
          <div className="card"><div style={{ fontWeight: 800, marginBottom: 6 }}>Agent · run a charge</div>
            <label>Employee</label><input value={mc.user} onChange={e => setMc(s => ({ ...s, user: e.target.value }))} placeholder="0x…" style={{ fontFamily: "ui-monospace" }} />
            <label>Amount (USDC)</label><input value={mc.amount} onChange={e => setMc(s => ({ ...s, amount: e.target.value }))} type="number" placeholder="0.00" />
            <label>Memo</label><input value={mc.memo} onChange={e => setMc(s => ({ ...s, memo: e.target.value }))} />
            <button className="btn gho" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || busy || !isAddress(mc.user) || !(Number(mc.amount) > 0)} onClick={() => w("meterCharge", [mc.user as `0x${string}`, parseEther(mc.amount || "0"), mc.memo])}>{busy ? "…" : "Run charge"}</button></div>
        </div>}

        {tab === "convert" && <div className="card" style={{ maxWidth: 440, margin: "0 auto" }}>
          <div style={{ background: "var(--bg)", border: "1px solid var(--bd2)", borderRadius: 12, padding: 13 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--mut)" }}><span>You pay · {u2e ? "USDC" : "EURC"}</span><span>Bal {swapBal.toLocaleString(undefined, { maximumFractionDigits: 4 })} <button onClick={() => setSamt(String(swapBal))} style={{ border: 0, background: "none", color: "var(--cy2)", fontWeight: 700, cursor: "pointer", padding: 0 }}>MAX</button></span></div><input value={samt} onChange={e => setSamt(e.target.value)} type="number" placeholder="0" style={{ border: 0, background: "transparent", fontSize: 24, fontWeight: 800, padding: "4px 0", width: "100%", color: "var(--txt)" }} /></div>
          <div style={{ textAlign: "center", margin: "-6px 0" }}><button className="btn gho" style={{ borderRadius: 99, padding: "6px 12px" }} onClick={() => { setU2e(v => !v); setSamt(""); }}>↑↓</button></div>
          <div style={{ background: "var(--bg)", border: "1px solid var(--bd2)", borderRadius: 12, padding: 13 }}><div style={{ fontSize: 12, color: "var(--mut)" }}>You receive · {u2e ? "EURC" : "USDC"}</div><div style={{ fontSize: 24, fontWeight: 800, padding: "4px 0", color: Number(outFmt) ? "var(--txt)" : "var(--mut)" }}>{outFmt}</div></div>
          <div style={{ fontSize: 12, color: "var(--mut)", margin: "10px 0" }}>0.3% fee · 1% max slippage</div>
          <button className="btn pri" style={{ width: "100%" }} disabled={!isConnected || busy || !(inUnits > 0n)} onClick={doSwap}>{!isConnected ? "Connect wallet" : busy ? "…" : !(inUnits > 0n) ? "Enter an amount" : swapNeedApprove ? "Approve EURC" : `Convert ${u2e ? "USDC → EURC" : "EURC → USDC"}`}</button>
        </div>}

        {tab === "pool" && <div className="grid">
          <div className="card"><div style={{ fontWeight: 800, marginBottom: 8 }}>Add liquidity</div>
            <div className="stats" style={{ marginBottom: 10 }}><div className="stat"><div className="l">USDC</div><div className="v" style={{ fontSize: 17 }}>${r ? Number(formatEther(r[0])).toLocaleString(undefined, { maximumFractionDigits: 0 }) : "0"}</div></div><div className="stat"><div className="l">EURC</div><div className="v" style={{ fontSize: 17 }}>€{r ? Number(formatUnits(r[1], ED)).toLocaleString(undefined, { maximumFractionDigits: 0 }) : "0"}</div></div><div className="stat"><div className="l">Your LP</div><div className="v" style={{ fontSize: 17, color: "var(--cy2)" }}>{lp.data ? Number(formatEther(lp.data as bigint)).toLocaleString(undefined, { maximumFractionDigits: 2 }) : "0"}</div></div></div>
            <label>USDC</label><input value={addU} onChange={e => setAddU(e.target.value)} type="number" placeholder="0.00" />
            <label>EURC</label><input value={addE} onChange={e => setAddE(e.target.value)} type="number" placeholder="0.00" />
            <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || busy || !(Number(addU) > 0) || !(addE_u > 0n)} onClick={doAdd}>{busy ? "…" : addNeedApprove ? "Approve EURC" : "Add liquidity"}</button></div>
          <div className="card"><div style={{ fontWeight: 800, marginBottom: 8 }}>Remove liquidity</div>
            <label>LP amount</label><div style={{ display: "flex", gap: 8 }}><input value={rmLp} onChange={e => setRmLp(e.target.value)} type="number" placeholder="0.00" /><button className="btn gho" onClick={() => lp.data && setRmLp(formatEther(lp.data as bigint))}>MAX</button></div>
            <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || busy || !(Number(rmLp) > 0)} onClick={() => w("removeLiquidity", [(() => { try { return parseEther(rmLp || "0"); } catch { return 0n; } })()])}>{busy ? "…" : "Remove liquidity"}</button></div>
        </div>}

        {tab === "yield" && <div className="card" style={{ maxWidth: 460, margin: "0 auto" }}>
          <div className="stats" style={{ marginBottom: 12 }}><div className="stat"><div className="l">APY</div><div className="v" style={{ color: "var(--cy2)" }}>{apyPct}%</div></div><div className="stat"><div className="l">Your balance</div><div className="v">${usd(ebal.data as bigint)}</div></div></div>
          <label>Deposit (USDC)</label><input value={edep} onChange={e => setEdep(e.target.value)} type="number" placeholder="0.00" />
          <button className="btn pri" style={{ width: "100%", marginTop: 10 }} disabled={!isConnected || busy || !(Number(edep) > 0)} onClick={() => w("earnDeposit", [], (() => { try { return parseEther(edep || "0"); } catch { return 0n; } })())}>{busy ? "…" : `Deposit & earn ${apyPct}%`}</button>
          <label style={{ marginTop: 14 }}>Withdraw amount (USDC)</label><div style={{ display: "flex", gap: 8 }}><input value={ewd} onChange={e => setEwd(e.target.value)} type="number" placeholder="0.00" /><button className="btn gho" onClick={() => ebal.data && setEwd(formatEther(ebal.data as bigint))}>MAX</button></div>
          <button className="btn gho" style={{ width: "100%", marginTop: 10 }} disabled={!isConnected || busy || !(Number(ewd) > 0)} onClick={() => w("earnWithdraw", [(() => { try { return parseEther(ewd || "0"); } catch { return 0n; } })()])}>{busy ? "…" : "Withdraw chosen amount"}</button>
          <div style={{ fontSize: 11.5, color: "var(--mut)", textAlign: "center", marginTop: 10 }}>Partial withdraw — remainder keeps earning. Idle treasury can route to USYC (concept).</div>
        </div>}

        {tab === "bridge" && <div className="card" style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ fontSize: 13, color: "var(--mut)", marginBottom: 10 }}>Move USDC from Arc to another chain via Circle CCTP (burn &amp; mint), powered by Arc App Kit. Deposit to your unified balance first.</div>
          <div className="out" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><div><div style={{ fontSize: 11, opacity: .85 }}>Unified USDC balance</div><div style={{ fontSize: 22, fontWeight: 800 }}>{ubBal !== null ? `$${ubBal}` : "—"}</div></div><button className="btn gho" style={{ padding: "7px 12px" }} disabled={ubBusy} onClick={loadUb}>{ubBusy ? "…" : "Refresh"}</button></div>
          <label>Deposit to unified balance (USDC)</label><div style={{ display: "flex", gap: 8 }}><input value={ubDep} onChange={e => setUbDep(e.target.value)} type="number" placeholder="0.00" /><button className="btn pri" disabled={!isConnected || ubBusy || !(Number(ubDep) > 0)} onClick={depositUb}>{ubBusy ? "…" : "Deposit"}</button></div>
          <div style={{ borderTop: "1px solid var(--bd)", margin: "14px 0 4px" }} />
          <label>Destination chain</label><select value={br.chain} onChange={e => setBr(b => ({ ...b, chain: e.target.value }))}>{DEST.map(c => <option key={c} value={c}>{c}</option>)}</select>
          <label>Recipient address</label><input value={br.to} onChange={e => setBr(b => ({ ...b, to: e.target.value }))} placeholder="0x…" style={{ fontFamily: "ui-monospace" }} />
          <label>Amount (USDC)</label><input value={br.amount} onChange={e => setBr(b => ({ ...b, amount: e.target.value }))} type="number" placeholder="0.00" />
          <button className="btn pri" style={{ width: "100%", marginTop: 12 }} disabled={!isConnected || !isAddress(br.to) || !(Number(br.amount) > 0)} onClick={doBridge}>{`Bridge to ${br.chain} →`}</button>
          {bst && <div style={{ fontSize: 12, color: "var(--cy2)", textAlign: "center", marginTop: 8 }}>{bst}</div>}
        </div>}
      </main>
    </div>
  );
}
