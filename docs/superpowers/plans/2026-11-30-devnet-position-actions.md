# Devnet position actions implementation plan

**Goal:** Implement the owner's Phase A specification: real Claim fees and Withdraw, then stop for the checkpoint.

**Architecture:** Keep the existing Fastify transaction-building and client-side wallet pattern. Return an ordered `transactions` array with a shared blockhash and expiry. Validate position account program, pool and owner before invoking builders. Use the pinned SDK's `wrapPosition`, `getPosition`, `claimSwapFee` and `removeLiquidity` methods.

**Tech stack:** Existing React, TypeScript, Fastify, zod and pinned DLMM SDK. No new dependencies.

**Spec:** Owner's attached Binwise handoff, Phase A (2026-11-30). The owner authorized continuation after PR #3 merged; deployment draft and Phase A3 are excluded.

## Constraints and implementation decisions

- Devnet only: check actual RPC genesis on server and client; turn DevnetGuard into an enforcing guard.
- Never transact on demo positions; use portfolio source plus current demo state.
- No invented token symbols: wallet quote amounts are explicitly labelled token Y when metadata is unavailable.
- Sign, send and confirm each transaction in order. Refresh blockhash before each signature to handle long multi-transaction flows. Stop on rejection/failure; report confirmed count and uncertain broadcasts, with explorer links. Do not automatically repeat a partially completed withdrawal.
- Reuse Modal, Button, SegmentedControl, toast, API client, formatting and wallet error classifier.
- Keep rate limiting; zod validation and controlled 400/403/404/503 responses.
- Owner performs real devnet signing. Never merge PRs.

## Tasks

- [x] Backend tests first: both routes success with serialized ordered transactions; invalid addresses/bps/close combinations; missing/wrong program/pool/owner; RPC/SDK failures; non-devnet; full range and close rules; rate limit.
- [x] Backend implementation in `lib/positionActions.ts`, `lib/liquidityValidation.ts`, `lib/dlmmSdk.ts` and `routes/liquidity.ts`; focused tests and typecheck passed.
- [x] Frontend tests first: claim and withdrawal success, rejection, chain error; percentages/close reset; multi-transaction order, partial cancellation, uncertain confirmation; wallet change, demo and non-devnet guards.
- [x] Implement shared position action component/flow and API types. Wire wallet cards and Copilot claim items; preserve disabled demo/Rebalance/Hedge. Focused tests and typecheck passed.
- [ ] Run complete frontend/backend suites, TypeScript, oxlint and Vite build; inspect UI without signing if available. Review changes, write owner manual steps, publish PR and wait for green CI.

## Review focus

1. Wrong owner/pool cannot reach SDK builders.
2. Misconfigured mainnet RPC cannot reach signing or building.
3. Partial withdrawal completion must never be described as nothing sent or silently retried.
4. Wallet changes while a modal/request is open cannot target stale positions.
5. Expired hashes and ambiguous confirmation must stop subsequent transactions and preserve explorer evidence.

## Execution record

- Added separate `unclaimedFees` to position responses and views. Existing `fees` is cumulative and remains the P&L input; using it for claim previews would include prior claims. Regression tests first reproduced the mismatch.
- Independent read-only review found two edge cases, both fixed with failing-then-passing regressions: close already-empty positions with `closePositionIfEmpty`; capture the signed signature before broadcast so a lost RPC response retains a Solscan link.
- Custom fee-recipient claims are rejected with an explanatory 400 rather than implying the connected owner receives them.
- Local verification: backend 297 tests / 30 suites; frontend 154 tests / 24 suites; both TypeScript checks, oxlint with zero warnings allowed, and Vite build pass.
- Browser inspection was attempted but the browser access host was unavailable. No visual/manual-wallet verification claimed. Temporary Vite server on port 5175 stopped; ports 4000 and 5173 were not used. No real transaction signed or sent.
- Owner must run the devnet wallet steps in the PR. Stop at Phase A checkpoint; no A3 or deploy work.
