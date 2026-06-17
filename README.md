# Falcon — Global Payouts & Treasury on Arc

Stablecoin Commerce Stack submission (Ignyte × Circle × Arc). Falcon lets UAE businesses **pay their global team**, settle supplier invoices in escrow, tokenize treasury bills, and run an AI payroll copilot — all in **USDC on Arc**, with a built-in DeFi suite.

**Live:** https://falcon-nine-drab.vercel.app
**Contract (Arc testnet):** `0x91181c3FE29d8020Fe46662f04687E9F6a3D8155`

## Tracks covered (all 4)
| Section | Track | What it does |
|---|---|---|
| Payouts | Cross-Border Payments & Remittances | Pay global contractors in USDC across corridors, real-time, ~$0.01 fee |
| Invoices | SME Trade Finance (Escrow/Settlement) | Milestone escrow: settle to supplier or void/refund |
| Treasury | RWA Tokenization + Compliance | Tokenize treasury bills/receivables into units; subscribe in USDC |
| Copilot | Agentic Economy | Budgeted agent that auto-runs payouts (Nanopayments / x402) |

DeFi suite: **Convert** (USDC⇄EURC AMM), **Pool** (add/remove liquidity), **Yield** (earn 5.5%, partial withdraw), **Bridge** (Circle CCTP / Arc App Kit → Base/Eth Sepolia, Avax Fuji).

## Circle products used
USDC · Circle Wallets (App ID) · CCTP / Bridge Kit (App Kit) · Gateway (unified balance) · Nanopayments (copilot, concept) · USYC & StableFX (treasury yield / FX, conceptual — gated).

## Stack
Next.js 16 (static export) · wagmi + viem · Solidity ^0.8.20. Arc testnet chainId 5042002, RPC `https://rpc.testnet.arc.network`, USDC native, EURC `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a`. `contracts/Falcon.sol` (deploy with EURC address arg).

## Circle Product Feedback
- **Why:** USDC native gas + deterministic finality on Arc are ideal for payroll; App Kit Bridge abstracts CCTP cleanly; Gateway unified balance simplifies the bridge step.
- **Worked well:** Bridge Kit testnet flow; predictable fees.
- **Improve:** typed/consistent testnet chain ids for Unified Balance; auto-add destination chain on bridge; a sandbox for gated USYC/StableFX.

Built on Arc · USDC · Circle.
