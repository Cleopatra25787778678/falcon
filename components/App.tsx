"use client";
/* Falcon — global payouts & treasury on Arc (Ignyte/Circle×Arc, dapp T-T2). All UI English.
   SKELETON B (distinct from T-T1): Tailwind utility classes (no inline <style>), useReducer state,
   modal wallet connect, sidebar layout. 8 sections. Contract = Falcon.sol. USDC native / EURC 6dec. */
import { useEffect, useReducer, useState } from "react";
import { useAccount, useConnect, useDisconnect, useChainId, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt, useSendTransaction } from "wagmi";
import { parseEther, formatEther, parseUnits, formatUnits, isAddress } from "viem";

const FC = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const EURC = (process.env.NEXT_PUBLIC_EURC_ADDRESS || "0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a") as `0x${string}`;
const ED = Number(process.env.NEXT_PUBLIC_EURC_DECIMALS || "6");
const ARC = 5042002, ARCHEX = "0x4CEF52";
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
const short = (a?: string) => a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
const money = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const CORRIDORS = [{ c: "🇵🇭", n: "Philippines" }, { c: "🇮🇳", n: "India" }, { c: "🇳🇬", n: "Nigeria" }, { c: "🇵🇰", n: "Pakistan" }, { c: "🇪🇬", n: "Egypt" }];
const INV_STATE = ["open", "settled", "void"];
const DEST = ["Base Sepolia", "Ethereum Sepolia", "Avalanche Fuji"];
const DEST_ID: Record<string, string> = { "Base Sepolia": "Base_Sepolia", "Ethereum Sepolia": "Ethereum_Sepolia", "Avalanche Fuji": "Avalanche_Fuji" };
const DEST_PARAMS: Record<string, any> = {
  "Base Sepolia": { chainId: "0x14a34", chainName: "Base Sepolia", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://sepolia.base.org"], blockExplorerUrls: ["https://sepolia.basescan.org"] },
  "Ethereum Sepolia": { chainId: "0xaa36a7", chainName: "Ethereum Sepolia", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"], blockExplorerUrls: ["https://sepolia.etherscan.io"] },
  "Avalanche Fuji": { chainId: "0xa869", chainName: "Avalanche Fuji", nativeCurrency: { name: "AVAX", symbol: "AVAX", decimals: 18 }, rpcUrls: ["https://api.avax-test.network/ext/bc/C/rpc"], blockExplorerUrls: ["https://testnet.snowtrace.io"] },
};
const SECTIONS: [string, string, string][] = [["payouts", "💵", "Payouts"], ["invoices", "🧾", "Invoices"], ["treasury", "🏛️", "Treasury"], ["copilot", "🤖", "Copilot"], ["bridge", "🌉", "Bridge"], ["convert", "⇄", "Convert"], ["pool", "💧", "Pool"], ["yield", "📈", "Yield"]];
async function addArc() { const e = (window as any).ethereum; if (!e) return; try { await e.request({ method: "wallet_addEthereumChain", params: [{ chainId: ARCHEX, chainName: "Arc Testnet", nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 }, rpcUrls: ["https://rpc.testnet.arc.network"], blockExplorerUrls: ["https://testnet.arcscan.app"] }] }); } catch { try { await e.request({ method: "wallet_switchEthereumChain", params: [{ chainId: ARCHEX }] }); } catch {} } }

// ---- single reducer for every form field (distinct from T-T1's many useState) ----
type F = Record<string, string>;
const INIT: F = { payTo: "", payAmt: "", cor: "Philippines", invPayee: "", invMemo: "", invAmt: "", billName: "", billPrice: "", billSupply: "", agProv: "", agAmt: "", mcUser: "", mcAmt: "", mcMemo: "Payroll run", sIn: "", addU: "", addE: "", rmLp: "", eDep: "", eWd: "", brTo: "", brAmt: "", brChain: "Base Sepolia", ubDep: "" };
function reducer(s: F, a: { k: string; v: string } | { reset: string[] }): F {
  if ("reset" in a) { const n = { ...s }; a.reset.forEach(k => (n[k] = INIT[k] ?? "")); return n; }
  return { ...s, [a.k]: a.v };
}

const card = "bg-slate-900/70 border border-slate-800 rounded-2xl p-4";
const inp = "w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-cyan-500";
const lbl = "block text-[11px] uppercase tracking-wide text-slate-400 mt-2 mb-1";
const btn = "rounded-xl font-bold text-sm transition disabled:opacity-40 disabled:cursor-not-allowed";

function InvoiceRow({ id, me, busy, run }: { id: bigint; me?: string; busy: boolean; run: (fn: string, a: any[]) => void }) {
  const { data } = useReadContract({ address: FC, abi: ABI, functionName: "getInvoice", args: [id] });
  if (!data) return null; const x = data as any; const payer = me?.toLowerCase() === x.payer.toLowerCase(); const payee = me?.toLowerCase() === x.payee.toLowerCase();
  const tone = ["text-amber-400", "text-emerald-400", "text-slate-500"][x.state];
  return (
    <div className="flex items-center gap-3 bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
      <div className="w-9 h-9 rounded-lg bg-cyan-500/15 grid place-items-center">🧾</div>
      <div className="flex-1 min-w-0"><div className="font-semibold truncate">{x.memo || `Invoice #${id}`}</div><div className="text-[11px] text-slate-500 font-mono">${money(x.amount)} · {short(x.payer)}→{short(x.payee)}</div></div>
      <span className={`text-[11px] ${tone}`}>● {INV_STATE[x.state]}</span>
      {x.state === 0 && payer && <button className={`${btn} bg-cyan-500 text-slate-950 px-3 py-1.5`} disabled={busy} onClick={() => run("settleInvoice", [id])}>Settle</button>}
      {x.state === 0 && payee && <button className={`${btn} bg-slate-800 text-slate-200 px-3 py-1.5`} disabled={busy} onClick={() => run("voidInvoice", [id])}>Void</button>}
    </div>
  );
}
function BillCard({ id, busy, sub }: { id: bigint; busy: boolean; sub: (id: bigint, q: bigint, v: bigint) => void }) {
  const { data } = useReadContract({ address: FC, abi: ABI, functionName: "getBill", args: [id] });
  const [q, setQ] = useState("1"); if (!data) return null; const x = data as any;
  const left = Number(x.supply) - Number(x.sold); const pct = Number(x.supply) > 0 ? Math.round(Number(x.sold) / Number(x.supply) * 100) : 0;
  return (
    <div className={card}>
      <div className="font-semibold">{x.name || `Bill #${id}`}</div>
      <div className="text-[11px] text-slate-500 font-mono mb-2">${money(x.price)}/unit · {left} left</div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-cyan-500" style={{ width: pct + "%" }} /></div>
      <div className="flex gap-2 mt-3"><input value={q} onChange={e => setQ(e.target.value)} type="number" className={`${inp} w-16`} /><button className={`${btn} bg-cyan-500 text-slate-950 flex-1 py-2.5`} disabled={busy || !(Number(q) > 0) || left <= 0} onClick={() => sub(id, BigInt(q || "0"), x.price * BigInt(q || "0"))}>{left <= 0 ? "Sold out" : `Subscribe $${money(x.price * BigInt(q || "0"))}`}</button></div>
    </div>
  );
}

export default function App() {
  const { address, isConnected } = useAccount(); const net = useChainId();
  const { connectors, connect } = useConnect(); const { disconnect } = useDisconnect();
  const [tab, setTab] = useState("payouts"); const [modal, setModal] = useState(false);
  const [f, dx] = useReducer(reducer, INIT);
  const set = (k: string) => (e: any) => dx({ k, v: e.target.value });
  const [u2e, setU2e] = useState(true); const [bst, setBst] = useState(""); const [ubBal, setUbBal] = useState<string | null>(null); const [ubBusy, setUbBusy] = useState(false);
  const tx = useWriteContract(); const rcpt = useWaitForTransactionReceipt({ hash: tx.data, query: { enabled: !!tx.data } });
  const send = useSendTransaction(); const srcpt = useWaitForTransactionReceipt({ hash: send.data, query: { enabled: !!send.data } });
  const busy = tx.isPending || rcpt.isLoading; const sbusy = send.isPending || srcpt.isLoading;
  const it = useReadContract({ address: FC, abi: ABI, functionName: "invoiceTotal" });
  const bt = useReadContract({ address: FC, abi: ABI, functionName: "billTotal" });
  const acr = useReadContract({ address: FC, abi: ABI, functionName: "agentCredit", args: address && isAddress(f.agProv) ? [f.agProv as `0x${string}`, address] : undefined, query: { enabled: !!address && isAddress(f.agProv) } });
  const res = useReadContract({ address: FC, abi: ABI, functionName: "reserves", query: { refetchInterval: 9000 } });
  const lp = useReadContract({ address: FC, abi: ABI, functionName: "lpOf", args: address ? [address] : undefined, query: { enabled: !!address } });
  const apy = useReadContract({ address: FC, abi: ABI, functionName: "earnApyBps" });
  const ebal = useReadContract({ address: FC, abi: ABI, functionName: "earnBalanceOf", args: address ? [address] : undefined, query: { enabled: !!address } });
  const alw = useReadContract({ address: EURC, abi: ERC, functionName: "allowance", args: address ? [address, FC] : undefined, query: { enabled: !!address } });
  const natBal = useBalance({ address, query: { enabled: !!address } });
  const eurcBal = useReadContract({ address: EURC, abi: ERC, functionName: "balanceOf", args: address ? [address] : undefined, query: { enabled: !!address } });
  const [wchain, setWchain] = useState<string | null>(null);
  useEffect(() => { const e = (window as any).ethereum; if (!e) return; e.request({ method: "eth_chainId" }).then((c: string) => setWchain(c)).catch(() => {}); const h = (c: string) => setWchain(c); e.on?.("chainChanged", h); return () => e.removeListener?.("chainChanged", h); }, []);
  const sIn = u2e ? (() => { try { return parseEther(f.sIn || "0"); } catch { return 0n; } })() : (() => { try { return parseUnits(f.sIn || "0", ED); } catch { return 0n; } })();
  const out = useReadContract({ address: FC, abi: ABI, functionName: "quote", args: [u2e, sIn], query: { enabled: sIn > 0n } });
  useEffect(() => { if (rcpt.isSuccess) { tx.reset(); dx({ reset: ["invPayee", "invMemo", "invAmt", "billName", "billPrice", "billSupply", "agProv", "agAmt", "mcUser", "sIn", "addU", "addE", "rmLp", "eDep", "eWd"] }); it.refetch(); bt.refetch(); res.refetch(); lp.refetch(); ebal.refetch(); alw.refetch(); } }, [rcpt.isSuccess]); // eslint-disable-line
  useEffect(() => { if (srcpt.isSuccess) { send.reset(); dx({ reset: ["payTo", "payAmt"] }); } }, [srcpt.isSuccess]); // eslint-disable-line
  useEffect(() => { if (tab === "bridge" && address) loadUb(); }, [tab, address]); // eslint-disable-line
  const wrong = (isConnected && net !== ARC) || (wchain !== null && wchain.toLowerCase() !== ARCHEX.toLowerCase());
  const run = (fn: string, a: any[], v?: bigint) => tx.writeContract({ address: FC, abi: ABI, functionName: fn as any, args: a, value: v });
  const r = res.data as readonly [bigint, bigint, bigint] | undefined;
  const outFmt = out.data === undefined ? "0" : u2e ? Number(formatUnits(out.data as bigint, ED)).toLocaleString(undefined, { maximumFractionDigits: 4 }) : Number(formatEther(out.data as bigint)).toLocaleString(undefined, { maximumFractionDigits: 4 });
  const minOut = out.data === undefined ? 0n : (out.data as bigint) * 99n / 100n;
  const swapApprove = !u2e && sIn > 0n && (alw.data === undefined || (alw.data as bigint) < sIn);
  const addE_u = (() => { try { return parseUnits(f.addE || "0", ED); } catch { return 0n; } })();
  const addApprove = addE_u > 0n && (alw.data === undefined || (alw.data as bigint) < addE_u);
  const apyPct = apy.data === undefined ? "—" : (Number(apy.data) / 100).toFixed(1);
  const swapBal = u2e ? (natBal.data ? Number(formatEther(natBal.data.value)) : 0) : (eurcBal.data !== undefined ? Number(formatUnits(eurcBal.data as bigint, ED)) : 0);
  const nInv = it.data !== undefined ? Number(it.data) : 0; const nBill = bt.data !== undefined ? Number(bt.data) : 0;
  function doSwap() { if (swapApprove) return tx.writeContract({ address: EURC, abi: ERC, functionName: "approve", args: [FC, sIn] }); if (u2e) run("swapUsdcToEurc", [minOut], sIn); else run("swapEurcToUsdc", [sIn, minOut]); }
  function doAdd() { if (addApprove) return tx.writeContract({ address: EURC, abi: ERC, functionName: "approve", args: [FC, addE_u] }); run("addLiquidity", [addE_u], (() => { try { return parseEther(f.addU || "0"); } catch { return 0n; } })()); }
  async function loadUb() { if (!address) return; setUbBusy(true); try { const { createUnifiedBalanceKitContext, getBalances } = await import("@circle-fin/unified-balance-kit"); const ctx = createUnifiedBalanceKitContext(); const r2: any = await getBalances(ctx as any, { token: "USDC", sources: { address, chains: ["Arc_Testnet"] }, includePending: true } as any); setUbBal(r2?.totalConfirmedBalance ?? "0"); } catch (e: any) { setBst("Balance: " + (e?.shortMessage || e?.message || "App Kit unavailable")); } finally { setUbBusy(false); } }
  async function depositUb() { if (!(Number(f.ubDep) > 0)) return; setUbBusy(true); setBst("Depositing…"); try { const p = (window as any).ethereum; const { createViemAdapterFromProvider } = await import("@circle-fin/adapter-viem-v2"); const { createUnifiedBalanceKitContext, deposit: ubD } = await import("@circle-fin/unified-balance-kit"); const adapter: any = await createViemAdapterFromProvider({ provider: p } as any); const ctx = createUnifiedBalanceKitContext(); await ubD(ctx as any, { from: { adapter, chain: "Arc_Testnet" }, token: "USDC", amount: f.ubDep } as any); setBst("✓ Deposited"); dx({ reset: ["ubDep"] }); for (let i = 0; i < 4; i++) { await new Promise(z => setTimeout(z, 5000)); await loadUb(); } } catch (e: any) { setBst("Deposit: " + (e?.shortMessage || e?.message || "failed")); } finally { setUbBusy(false); } }
  async function doBridge() {
    if (!isAddress(f.brTo) || !(Number(f.brAmt) > 0)) return; setBst("Bridging via Circle CCTP…");
    try {
      const p = (window as any).ethereum;
      try { await p.request({ method: "wallet_addEthereumChain", params: [DEST_PARAMS[f.brChain]] }); } catch {}
      try { await p.request({ method: "wallet_addEthereumChain", params: [{ chainId: ARCHEX, chainName: "Arc Testnet", nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 }, rpcUrls: ["https://rpc.testnet.arc.network"], blockExplorerUrls: ["https://testnet.arcscan.app"] }] }); } catch {}
      const { createViemAdapterFromProvider } = await import("@circle-fin/adapter-viem-v2");
      const { createUnifiedBalanceKitContext, spend } = await import("@circle-fin/unified-balance-kit");
      const adapter: any = await createViemAdapterFromProvider({ provider: p } as any); const ctx = createUnifiedBalanceKitContext();
      await spend(ctx as any, { from: { adapter }, to: { adapter, chain: DEST_ID[f.brChain] || "Base_Sepolia", recipientAddress: f.brTo, useForwarder: false }, token: "USDC", amount: f.brAmt } as any);
      setBst(`✓ Bridged to ${f.brChain}`); dx({ reset: ["brTo", "brAmt"] });
    } catch (e: any) { setBst("Bridge: " + (e?.shortMessage || e?.message || "App Kit unavailable")); }
  }
  const heads: Record<string, [string, string]> = { payouts: ["Pay your global team", "Cross-border payouts in USDC on Arc"], invoices: ["Invoices in escrow", "Milestone settlement for suppliers"], treasury: ["Tokenized treasury", "Fractional bills / receivables (RWA)"], copilot: ["Payroll copilot", "Agent auto-runs payouts (Nanopayments)"], bridge: ["Bridge USDC", "Cross-chain via Circle CCTP / App Kit"], convert: ["Convert", "USDC ⇄ EURC on-chain AMM"], pool: ["Liquidity", "Provide USDC/EURC, earn fees"], yield: ["Yield", "Earn on idle treasury · partial withdraw"] };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex" style={{ fontFamily: "'Space Grotesk',ui-sans-serif,system-ui" }}>
      <aside className="w-48 shrink-0 bg-slate-900 border-r border-slate-800 min-h-screen p-3 flex flex-col gap-1">
        <div className="flex items-center gap-2 font-extrabold text-base px-2 pt-1 pb-3"><span className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 text-slate-950 grid place-items-center">🦅</span>Falcon</div>
        {SECTIONS.map(([t, ic, l], i) => <div key={t}><button className={`flex items-center gap-2 w-full text-left text-sm font-semibold px-3 py-2.5 rounded-xl ${tab === t ? "bg-slate-800 text-cyan-300" : "text-slate-400 hover:text-slate-100 hover:bg-white/5"}`} onClick={() => setTab(t)}><span>{ic}</span>{l}</button>{i === 3 && <div className="border-t border-slate-800 my-1.5" />}</div>)}
        <div className="flex-1" />
        <div className="text-[11px] text-slate-500 px-2">Built on <a className="text-cyan-400" href="https://arc.network" target="_blank" rel="noopener noreferrer">Arc</a> · USDC · Circle</div>
      </aside>
      <main className="flex-1 min-w-0 p-6 md:px-8">
        <div className="flex items-center gap-3 mb-5">
          <div><h1 className="text-xl font-extrabold">{heads[tab][0]}</h1><div className="text-xs text-slate-400">{heads[tab][1]}</div></div>
          <div className="ml-auto flex items-center gap-2.5">
            {wrong && <button className="rounded-full text-xs font-bold px-3 py-2 bg-rose-500/15 text-rose-300 border border-rose-500/30" onClick={addArc}>● Wrong network — switch to Arc</button>}
            <button className={`${btn} bg-cyan-500 text-slate-950 px-4 py-2`} onClick={() => isConnected ? disconnect() : setModal(true)}>{isConnected ? short(address) : "Connect"}</button>
          </div>
        </div>

        {tab === "payouts" && <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3.5">
            <div className={card}><div className="text-xs text-slate-400">Currency</div><div className="text-2xl font-extrabold">USDC</div></div>
            <div className={card}><div className="text-xs text-slate-400">Avg fee</div><div className="text-2xl font-extrabold text-emerald-400">$0.01</div></div>
            <div className={card}><div className="text-xs text-slate-400">Settlement</div><div className="text-2xl font-extrabold text-cyan-300">real-time</div></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-3.5 items-start">
            <div className={card}><div className="font-bold mb-2">Corridors</div>{CORRIDORS.map(c => <button key={c.n} className={`flex items-center gap-3 w-full text-left rounded-xl px-3.5 py-3 mb-2 border ${f.cor === c.n ? "border-cyan-500" : "border-slate-800"} bg-slate-900/70`} onClick={() => dx({ k: "cor", v: c.n })}><span className="text-xl">{c.c}</span><span className="flex-1 font-semibold">{c.n}</span><span className="text-[11px] text-slate-500">USDC</span></button>)}<div className="text-[11px] text-slate-500 mt-1.5">Cross-chain via CCTP / Bridge Kit · FX via StableFX</div></div>
            <div className={card}><div className="font-extrabold mb-1.5">New payout · {f.cor}</div>
              <label className={lbl}>Contractor address</label><input value={f.payTo} onChange={set("payTo")} placeholder="0x…" className={`${inp} font-mono`} />
              <label className={lbl}>Amount (USDC)</label><input value={f.payAmt} onChange={set("payAmt")} type="number" placeholder="0.00" className={inp} />
              <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || sbusy || !isAddress(f.payTo) || !(Number(f.payAmt) > 0)} onClick={() => send.sendTransaction({ to: f.payTo as `0x${string}`, value: parseEther(f.payAmt || "0") })}>{sbusy ? "Settling…" : "Pay · settle USDC"}</button>
              {srcpt.isSuccess && <div className="text-xs text-emerald-400 text-center mt-2">✓ Paid on Arc</div>}
            </div>
          </div>
        </>}

        {tab === "invoices" && <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-3.5 items-start">
          <div><div className="font-bold mb-2">Invoices · {nInv}</div>{nInv > 0 ? Array.from({ length: nInv }, (_, i) => BigInt(nInv - 1 - i)).map(id => <div key={id.toString()} className="mb-2"><InvoiceRow id={id} me={address} busy={busy} run={run} /></div>) : <div className="text-slate-500 py-5">No invoices yet.</div>}</div>
          <div className={card}><div className="font-extrabold mb-1.5">Raise invoice (escrow)</div>
            <label className={lbl}>Supplier (payee)</label><input value={f.invPayee} onChange={set("invPayee")} placeholder="0x…" className={`${inp} font-mono`} />
            <label className={lbl}>Memo</label><input value={f.invMemo} onChange={set("invMemo")} placeholder="PO-104 · 30% milestone" className={inp} />
            <label className={lbl}>Amount (USDC)</label><input value={f.invAmt} onChange={set("invAmt")} type="number" placeholder="0.00" className={inp} />
            <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || busy || !isAddress(f.invPayee) || !(Number(f.invAmt) > 0)} onClick={() => run("raiseInvoice", [f.invPayee as `0x${string}`, f.invMemo], parseEther(f.invAmt || "0"))}>{busy ? "…" : "Fund invoice"}</button>
          </div>
        </div>}

        {tab === "treasury" && <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-3.5 items-start">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{nBill > 0 ? Array.from({ length: nBill }, (_, i) => BigInt(nBill - 1 - i)).map(id => <BillCard key={id.toString()} id={id} busy={busy} sub={(id, q, v) => run("subscribeBill", [id, q], v)} />) : <div className="text-slate-500 py-5">No bills yet.</div>}</div>
          <div className={card}><div className="font-extrabold mb-1.5">Issue a bill (RWA)</div><div className="text-xs text-slate-400 mb-1.5">Tokenize a treasury bill/receivable into units. Idle proceeds can route to USYC (concept).</div>
            <label className={lbl}>Bill name</label><input value={f.billName} onChange={set("billName")} placeholder="UAE 90-day T-bill" className={inp} />
            <label className={lbl}>Price / unit (USDC)</label><input value={f.billPrice} onChange={set("billPrice")} type="number" placeholder="100" className={inp} />
            <label className={lbl}>Total units</label><input value={f.billSupply} onChange={set("billSupply")} type="number" placeholder="500" className={inp} />
            <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || busy || !f.billName || !(Number(f.billPrice) > 0) || !(Number(f.billSupply) > 0)} onClick={() => run("issueBill", [f.billName, parseEther(f.billPrice || "0"), BigInt(f.billSupply || "0")])}>{busy ? "…" : "Issue bill"}</button>
          </div>
        </div>}

        {tab === "copilot" && <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
          <div className={card}><div className="font-extrabold mb-1.5">Fund payroll copilot</div><div className="text-xs text-slate-400 mb-1.5">Budget an agent that runs scheduled payouts within limits — gas-free sub-cent via Nanopayments (x402).</div>
            <label className={lbl}>Agent / provider</label><input value={f.agProv} onChange={set("agProv")} placeholder="0x…" className={`${inp} font-mono`} />
            {isAddress(f.agProv) && acr.data !== undefined && <div className="text-xs text-slate-400 my-1.5">Budget: <b className="text-cyan-300">${money(acr.data as bigint)}</b></div>}
            <label className={lbl}>Budget (USDC)</label><input value={f.agAmt} onChange={set("agAmt")} type="number" placeholder="0.00" className={inp} />
            <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || busy || !isAddress(f.agProv) || !(Number(f.agAmt) > 0)} onClick={() => run("loadAgent", [f.agProv as `0x${string}`], parseEther(f.agAmt || "0"))}>{busy ? "…" : "Fund copilot 🤖"}</button></div>
          <div className={card}><div className="font-extrabold mb-1.5">Agent · run a charge</div>
            <label className={lbl}>Employee</label><input value={f.mcUser} onChange={set("mcUser")} placeholder="0x…" className={`${inp} font-mono`} />
            <label className={lbl}>Amount (USDC)</label><input value={f.mcAmt} onChange={set("mcAmt")} type="number" placeholder="0.00" className={inp} />
            <label className={lbl}>Memo</label><input value={f.mcMemo} onChange={set("mcMemo")} className={inp} />
            <button className={`${btn} bg-slate-800 text-slate-100 w-full py-2.5 mt-3`} disabled={!isConnected || busy || !isAddress(f.mcUser) || !(Number(f.mcAmt) > 0)} onClick={() => run("meterCharge", [f.mcUser as `0x${string}`, parseEther(f.mcAmt || "0"), f.mcMemo])}>{busy ? "…" : "Run charge"}</button></div>
        </div>}

        {tab === "convert" && <div className={`${card} max-w-md mx-auto`}>
          <div className="bg-slate-950 border border-slate-700 rounded-xl p-3"><div className="flex justify-between text-xs text-slate-400"><span>You pay · {u2e ? "USDC" : "EURC"}</span><span>Bal {swapBal.toLocaleString(undefined, { maximumFractionDigits: 4 })} <button className="text-cyan-300 font-bold" onClick={() => dx({ k: "sIn", v: String(swapBal) })}>MAX</button></span></div><input value={f.sIn} onChange={set("sIn")} type="number" placeholder="0" className="w-full bg-transparent text-2xl font-extrabold outline-none mt-1" /></div>
          <div className="text-center -my-2.5"><button className="rounded-full bg-slate-800 border border-slate-700 px-3 py-1.5" onClick={() => { setU2e(v => !v); dx({ k: "sIn", v: "" }); }}>↑↓</button></div>
          <div className="bg-slate-950 border border-slate-700 rounded-xl p-3"><div className="text-xs text-slate-400">You receive · {u2e ? "EURC" : "USDC"}</div><div className={`text-2xl font-extrabold mt-1 ${Number(outFmt) ? "text-slate-100" : "text-slate-600"}`}>{outFmt}</div></div>
          <div className="text-xs text-slate-400 my-2.5">0.3% fee · 1% max slippage</div>
          <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-3`} disabled={!isConnected || busy || !(sIn > 0n)} onClick={doSwap}>{!isConnected ? "Connect wallet" : busy ? "…" : !(sIn > 0n) ? "Enter an amount" : swapApprove ? "Approve EURC" : `Convert ${u2e ? "USDC → EURC" : "EURC → USDC"}`}</button>
        </div>}

        {tab === "pool" && <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
          <div className={card}><div className="font-extrabold mb-2">Add liquidity</div>
            <div className="grid grid-cols-3 gap-2 mb-2.5 text-center">
              <div className="bg-slate-950 rounded-xl p-2.5"><div className="text-[10px] text-slate-500">USDC</div><div className="font-bold text-sm">${r ? Number(formatEther(r[0])).toLocaleString(undefined, { maximumFractionDigits: 0 }) : "0"}</div></div>
              <div className="bg-slate-950 rounded-xl p-2.5"><div className="text-[10px] text-slate-500">EURC</div><div className="font-bold text-sm">€{r ? Number(formatUnits(r[1], ED)).toLocaleString(undefined, { maximumFractionDigits: 0 }) : "0"}</div></div>
              <div className="bg-slate-950 rounded-xl p-2.5"><div className="text-[10px] text-slate-500">Your LP</div><div className="font-bold text-sm text-cyan-300">{lp.data ? Number(formatEther(lp.data as bigint)).toLocaleString(undefined, { maximumFractionDigits: 2 }) : "0"}</div></div>
            </div>
            <label className={lbl}>USDC</label><input value={f.addU} onChange={set("addU")} type="number" placeholder="0.00" className={inp} />
            <label className={lbl}>EURC</label><input value={f.addE} onChange={set("addE")} type="number" placeholder="0.00" className={inp} />
            <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || busy || !(Number(f.addU) > 0) || !(addE_u > 0n)} onClick={doAdd}>{busy ? "…" : addApprove ? "Approve EURC" : "Add liquidity"}</button></div>
          <div className={card}><div className="font-extrabold mb-2">Remove liquidity</div>
            <label className={lbl}>LP amount</label><div className="flex gap-2"><input value={f.rmLp} onChange={set("rmLp")} type="number" placeholder="0.00" className={inp} /><button className={`${btn} bg-slate-800 text-slate-100 px-3`} onClick={() => lp.data && dx({ k: "rmLp", v: formatEther(lp.data as bigint) })}>MAX</button></div>
            <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || busy || !(Number(f.rmLp) > 0)} onClick={() => run("removeLiquidity", [(() => { try { return parseEther(f.rmLp || "0"); } catch { return 0n; } })()])}>{busy ? "…" : "Remove liquidity"}</button></div>
        </div>}

        {tab === "yield" && <div className={`${card} max-w-md mx-auto`}>
          <div className="grid grid-cols-2 gap-3 mb-3"><div className="bg-slate-950 rounded-xl p-3 text-center"><div className="text-xs text-slate-400">APY</div><div className="text-2xl font-extrabold text-cyan-300">{apyPct}%</div></div><div className="bg-slate-950 rounded-xl p-3 text-center"><div className="text-xs text-slate-400">Your balance</div><div className="text-2xl font-extrabold">${money(ebal.data as bigint)}</div></div></div>
          <label className={lbl}>Deposit (USDC)</label><input value={f.eDep} onChange={set("eDep")} type="number" placeholder="0.00" className={inp} />
          <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-2.5`} disabled={!isConnected || busy || !(Number(f.eDep) > 0)} onClick={() => run("earnDeposit", [], (() => { try { return parseEther(f.eDep || "0"); } catch { return 0n; } })())}>{busy ? "…" : `Deposit & earn ${apyPct}%`}</button>
          <label className={lbl}>Withdraw amount (USDC)</label><div className="flex gap-2"><input value={f.eWd} onChange={set("eWd")} type="number" placeholder="0.00" className={inp} /><button className={`${btn} bg-slate-800 text-slate-100 px-3`} onClick={() => ebal.data && dx({ k: "eWd", v: formatEther(ebal.data as bigint) })}>MAX</button></div>
          <button className={`${btn} bg-slate-800 text-slate-100 w-full py-2.5 mt-2.5`} disabled={!isConnected || busy || !(Number(f.eWd) > 0)} onClick={() => run("earnWithdraw", [(() => { try { return parseEther(f.eWd || "0"); } catch { return 0n; } })()])}>{busy ? "…" : "Withdraw chosen amount"}</button>
          <div className="text-[11px] text-slate-500 text-center mt-2.5">Partial withdraw — remainder keeps earning. Idle treasury can route to USYC (concept).</div>
        </div>}

        {tab === "bridge" && <div className={`${card} max-w-md mx-auto`}>
          <div className="text-sm text-slate-400 mb-2.5">Move USDC from Arc to another chain via Circle CCTP (burn &amp; mint), powered by App Kit. Deposit to unified balance first.</div>
          <div className="rounded-xl p-3 mb-1 bg-gradient-to-r from-cyan-700 to-cyan-500 text-slate-950 flex justify-between items-center"><div><div className="text-[11px] opacity-80">Unified USDC balance</div><div className="text-xl font-extrabold">{ubBal !== null ? `$${ubBal}` : "—"}</div></div><button className="rounded-lg bg-slate-950/20 px-3 py-1.5 text-sm font-bold" disabled={ubBusy} onClick={loadUb}>{ubBusy ? "…" : "Refresh"}</button></div>
          <label className={lbl}>Deposit to unified balance (USDC)</label><div className="flex gap-2"><input value={f.ubDep} onChange={set("ubDep")} type="number" placeholder="0.00" className={inp} /><button className={`${btn} bg-cyan-500 text-slate-950 px-4`} disabled={!isConnected || ubBusy || !(Number(f.ubDep) > 0)} onClick={depositUb}>{ubBusy ? "…" : "Deposit"}</button></div>
          <div className="border-t border-slate-800 my-3.5" />
          <label className={lbl}>Destination chain</label><select value={f.brChain} onChange={set("brChain")} className={inp}>{DEST.map(c => <option key={c} value={c}>{c}</option>)}</select>
          <label className={lbl}>Recipient address</label><input value={f.brTo} onChange={set("brTo")} placeholder="0x…" className={`${inp} font-mono`} />
          <label className={lbl}>Amount (USDC)</label><input value={f.brAmt} onChange={set("brAmt")} type="number" placeholder="0.00" className={inp} />
          <button className={`${btn} bg-cyan-500 text-slate-950 w-full py-2.5 mt-3`} disabled={!isConnected || !isAddress(f.brTo) || !(Number(f.brAmt) > 0)} onClick={doBridge}>{`Bridge to ${f.brChain} →`}</button>
          {bst && <div className="text-xs text-cyan-300 text-center mt-2">{bst}</div>}
        </div>}
      </main>

      {modal && <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setModal(false)}>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-xs" onClick={e => e.stopPropagation()}>
          <div className="font-extrabold mb-3">Connect a wallet</div>
          {connectors.map(c => <button key={c.uid} className="block w-full text-left rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-3 mb-2 font-semibold text-sm" onClick={() => { connect({ connector: c }); setModal(false); }}>{c.name}</button>)}
          <button className="text-xs text-slate-500 mt-1" onClick={() => setModal(false)}>Cancel</button>
        </div>
      </div>}
    </div>
  );
}
