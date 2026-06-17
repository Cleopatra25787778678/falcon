# Ignyte Submission — Falcon

**Title:** Falcon — Global Payouts & Treasury on Arc
**Short description:** UAE businesses pay their global team in USDC, settle supplier invoices via milestone escrow, tokenize treasury bills (RWA), and run an AI payroll copilot — with a built-in DeFi suite (convert, pool, yield, bridge). Settled on Arc.

**Track(s):** All four — Cross-Border Payments, SME Trade Finance, RWA Tokenization, Agentic Economy.

**Circle Developer Account email:** trinidadsteward8635@gmail.com

**Circle products used on Arc:**
- [x] USDC · [x] Wallets (App ID `86609b16-…`) · [x] Gateway (unified balance for Bridge)
- [x] CCTP / Bridge Kit (Arc App Kit → Base/Eth Sepolia, Avax Fuji)
- [x] Nanopayments (payroll copilot, x402 — conceptual)
- [x] USYC (treasury yield — conceptual, gated) · [x] StableFX (corridor FX — conceptual, gated)

**Functional MVP:** Next.js + wagmi frontend + on-chain `Falcon.sol` (Arc testnet `0x91181c3FE29d8020Fe46662f04687E9F6a3D8155`). Diagram: `architecture.svg`.
**Demo URL:** https://falcon-nine-drab.vercel.app
**GitHub:** https://github.com/Cleopatra25787778678/falcon
**Video + slides:** (to be recorded)

## Circle Product Feedback
- **Why these products:** native USDC on Arc makes dollar payroll trivial; App Kit Bridge abstracts CCTP burn/mint; Gateway unified balance removes per-chain juggling; Nanopayments suits a copilot running many small payouts.
- **Worked well:** Bridge Kit testnet quickstart; predictable fees; viem/wagmi support.
- **Improve:** consistent testnet chain identifiers; auto-add destination chain on bridge; self-serve sandbox for gated USYC/StableFX.
- **Recommendations:** typed chain enums; one-call deposit+bridge; faucet links for destination gas.
