# Pump.fun 6h Paper Sprint — BUILD NOTES (design brief + run log)

Competition: `u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81`
$2 pot, top 10 paid, ranked by net_pnl (SOL, lamports). Dev phase graded on the kit's
frozen 24h dev window (128,058 events, 1,222 mints, 35 completes); the FINAL phase runs
on a fresh 6h window that does not exist yet — so the strategy must win on the dev
window WITHOUT brittle per-coin overfitting: flat parameter regions, both-half wins,
multi-fail-key robustness.

## Hard gates (from competition.yaml + RULES.txt)
- Capital 10 SOL. Max 5 open positions. Max buy per reply = 1% of the coin's real SOL
  reserve. Max 16 orders per batch. No shorts/leverage. Latency 2 slots.
- Fees: protocol 95 bps + creator 30 bps, base 5,000 + priority 100,000 lamports per
  order (tx fee 105,000 lamports = 0.000105 SOL per order, filled or not), 2% of txs fail.
- Guardrails: round trip >= 0.01 SOL on EACH of >= 20 distinct coins; max drawdown <= 50%.
- Prize eligibility: net PnL > 0 SOL after all fees. Entry executed twice; action logs
  must match byte for byte -> fully deterministic (no clock, no Math.random, no env).
- Entrypoint main.ts at repo root, Node 22 type-stripping, zero dependencies.
- Everything the bot runs ships in the repo; no network, no secrets at runtime.

## Winner-bar (measured on the dev window with the kit's own sim port, mean of 4 fail keys)
House pilots, shipped defaults:
- momentum: -9.59 SOL, dd 0.99 (FAILS the 50% drawdown guardrail), 5/85 trips win
- reversion: -3.91 SOL, dd 0.51 (FAILS guardrail), 115/423 trips win
- sniper:   -0.48 SOL, dd 0.054 (passes), 45/348 trips win, 348 coins
- hold-cash: 0 SOL by definition. equal-weight: not yet measured (buy-and-hold, expected < 0).
TARGET: net PnL > 0 SOL on dev, dd <= 0.30, >= 25 coins, positive on both window
halves, worst fail key still > 0 if possible. Stretch: >= +0.5 SOL.

## Dataset forensics (own analysis, /tmp/analyze.ts + /tmp/reserve.ts)
- 23.4% of coins reach 2x from create price at some point; 6.5% reach 5x; 3.8% reach 10x;
  max multiple caps at ~14.7x (curve completion). Median coin max is only 1.24x.
  Median time for 2x+ coins to reach their max: 52 slots (~21 s).
- Buying at a real-reserve crossing and HOLDING loses on median: at RQ>=2, +30 slots
  median +4.4% (62% positive, mean +21.5% — fat right tail); +100 slots median -0.9%;
  +300 slots median -9.7%. At RQ>=10, +30 median -1.3%. Conclusion: the edge is SHORT
  continuation (~30 slots) plus catching the right tail — not holding.
- Fee math kills tiny buys: a 0.005 SOL buy pays 0.00021 SOL in tx fees alone (4.2%)
  plus ~2.5% curve fees per round trip. Stakes must be >= 0.05 SOL to dilute tx fees,
  which needs real reserve >= 5 SOL at the 1% cap. Early sniping at RQ < 1 SOL is
  fee-dominated — that is why the sniper pilot loses despite 348 coins.
- Momentum pilot dies by over-sizing (2 SOL/coin, 6 SOL exposure, loose 20% SL /
  30% trail, 1500-slot holds) and chasing pump tops. Reversion dies by catching
  falling knives (dd 0.51).

## Design: "DipRide" (own code, written from scratch)
- Entry: reserve-gated momentum continuation. Coin qualifies when real SOL in
  [minRq, maxRq], age >= minAge, last-W-slot tape shows net SOL inflow >= minNetSol,
  >= minBuys buys from >= minBuyers distinct wallets, price up minUp..maxUp vs window
  start, price >= nearHigh of window high, newer-half inflow >= older-half (acceleration).
  This waits for real traction (reserve big enough for a meaningful stake) instead of
  sniping dust at RQ ~ 0.
- Sizing: small first buy (initialSol), pyramid adds (addSol) ONLY into strength
  (price above last buy, flow still positive), up to maxStake per coin; total exposure
  capped (maxExposureSol) so one bad run cannot breach the 50% drawdown guardrail.
- Exits (checked first every batch): hard stop-loss vs cost, trailing stop once armed,
  fade exit on negative net flow, big-single-sell exit, time limit (maxHold) unless up
  enough. No fixed take-profit cap — the trailing stop is what lets a 2-5x runner pay
  for the losers; the tail is the whole edge.
- Deterministic: insertion-ordered maps only, slot/block_time from the batch stream,
  no randomness, no I/O, no clock.
- Guardrail: entries naturally number in the dozens on dev; a probe mechanism is NOT
  included unless the measured coin count falls short.

## Ordered build steps
1. Brief (this file) + baseline measurements. DONE (see above).
2. Write strategy.ts (parameterized, own code) + main.ts (thin runBot wrapper).
3. Sweep with the kit sim port: entry window, stake/add sizes, SL/trail/hold — pick a
   FLAT region, not the single best cell; verify both window halves + 4 fail keys.
4. grade-local --driver process (docker is NOT installed on this VM) + --stress.
5. Self-review vs RULES.txt; README (3 badge lines) + LICENSE + .makefun/owner.json.
6. Hand off ready-to-submit (no repo creation, no bundle, no submit — parent does those).

## Sweep path (kit sim port, quick mode = 1 fail key unless noted)
1. Defaults (RQ>=2, up>=3%, SL 12%, trail 15%, hold 120): -4.39 SOL, dd 0.487.
2. Entry tightness: RQ 10 + up 15% + 6 buyers -> -1.79. Tighter is better.
3. Exits: hold 60 >> 120; trail 0.30 > 0.15; SL 0.08 -> -0.377.
4. Trail arm irrelevant (never binds before hold/SL); hold 30/45/90 all worse than 60.
5. Tighter entries: RQ 20 + up 20% + 6 buyers -> +0.168 (first positive).
6. Entry refine: RQ 20 + up 18% -> +0.279 (region RQ 18-22 / up 0.18-0.22 all positive).
7. Sizing: initial 0.05 + add 0.10 + maxStake 0.50 -> +0.376 (bigger adds help).
8. Exits refine: hold 60 + trail 0.25 + SL 0.08 -> +0.463.
9. Entry shape: minAge 0 (no age floor) -> +0.572; nearHigh 0.9, maxPriceUp 0.8, maxRq 60.
10. Adds/fade: addStep 0.05 (adds only after +5% from last buy) -> +0.733; fade OFF,
    maxExposure 2.5 vs 4 identical (cap never binds past 2.5).
11. buySlipBps 500 -> +0.739, dd 0.079 (vs 1000: +0.733, dd 0.104). Taken.
FULL VALIDATION (4 fail keys + halves) on final params: mean +0.937, worst +0.733,
exBest +0.023 (net WITHOUT best trip still positive on sim seed); h0 -0.458,
h1 +1.465 (edge lives more in the 2nd half — final-window risk, stated in README).

## FINAL PARAMS (DEFAULT_PARAMS in strategy.ts)
window 30, minNetSol 1, minBuys 3, minBuyers 6, minPriceUp 0.18, maxPriceUp 0.8,
accel 0, nearHigh 0.9, minRqSol 20, maxRqSol 60, minAge 0,
initialSol 0.05, addSol 0.1, maxStakeSol 0.5, addStep 0.05, addNetSol 0,
minBuySol 0.01, buySlipBps 500,
stopLoss 0.08, trail 0.25, trailArm 0.15, fadeWindow 15, fadeNetSol off,
bigSellSol off, maxHold 60, holdIfUp 0.1, cooldown 100, maxEntries 2,
maxExposureSol 2.5.

## GRADE-LOCAL (kit grader, --driver process --worktree; docker NOT on this VM)
- net PnL +0.992436956 SOL (return +9.92%, 90% interval -0.69 .. +3.07 SOL)
- 391 fills, 96 coins, 146 round trips, win rate 19.9%, max drawdown 0.0784
- Guardrails MET (96 coins >= 0.01 SOL round trips; dd ok)
- Fees 0.438 SOL curve + 0.042 SOL tx; at 2x fees net +0.505 SOL
- L1 regrade reproduced byte for byte (deterministic)
- Caveat: top 3 coins made 83% of gains on the grade-local seed (without them
  -0.81 SOL); the sim seed says exBest +0.023. Tail-dependent by design — the
  trailing stop exists to bank the rare runner. Final window is fresh 6h data.
- "eligible ranked yes, prize no" only because this local run carries no transcripts
  (parent bundles + submits); "authored 0.000000000" likewise (no transcripts here).
- result_sha256 cannot equal the server's: local node v24.22.1 vs grader node
  v26.13.1 / server sandbox node 22.23.4 — a harness-version difference, not a score one.
- --stress 20 (2 jobs): RUNNING at time of writing — see below.

## Run log
- 2026-12-10 ~16:09 WIB: heavy lock acquired (watcher-pumpfun). Kit RULES.txt +
  competition.yaml read in full. SDK + 3 pilots + sim port studied.
- Baselines measured (sim, 4 fail keys): momentum -9.59 / reversion -3.91 / sniper -0.48.
- Dataset forensics done (see above). Design decided: reserve-gated continuation +
  pyramid + trailing exits.
