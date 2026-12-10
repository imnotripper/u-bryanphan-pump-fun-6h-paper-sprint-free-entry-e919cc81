[![make.fun · u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/imnotripper/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/imnotripper/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)

# DipRide — Pump.fun 6h Paper Sprint

A deterministic paper-trading bot for the [Pump.fun 6h Paper Sprint](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81) on make.fun (`pumpfun-replay` template, `pumpfun-forward-6h` dataset, ranked by net PnL). Paper money only — no real funds are traded.

## Strategy

Most pump.fun coins fade; a few run 2–14x. DipRide fishes for short continuation
plus the rare runner, under the hard constraints of the replay:

- **Reserve-gated entries.** A buy must be big enough to survive fees (tx fees alone
  are 0.000105 SOL per order), and each buy is capped at 1% of the coin's real SOL
  reserve — so a coin is only bought once it holds real SOL. No dust-sniping.
- **Momentum continuation.** Entry needs net SOL inflow over a 30-slot window from
  several distinct buyers, price rising but near its window high, and inflow
  accelerating into the newer half of the window.
- **Pyramid into strength only.** Small first buy; adds only while the price stepped
  up from the last buy and flow is still positive, up to a per-coin cap. Total
  exposure is capped so one bad run cannot breach the 50% drawdown guardrail.
- **Trailing exits.** A hard stop-loss, a trailing stop once armed (the trailing stop —
  not a fixed take-profit — is what banks a 2–5x runner), a fade exit on negative
  flow, a big-sell exit, and a time limit.

Full forensics, baseline measurements and the winner-bar are in
[`BUILD-NOTES.md`](BUILD-NOTES.md).

## Layout

- `main.ts` — entrypoint, run by the grader as `node /bot/main.ts`.
- `strategy.ts` — the strategy (parameterized; `DEFAULT_PARAMS` is what trades).
- `vendor/makefun-bot.ts` — the kit's protocol shim (vendored, byte-identical copy of
  the kit's `sdk/ts/makefun-bot.ts`).
- `BUILD-NOTES.md` — design brief, dataset forensics, sweep results, grade numbers.
- `.makefun/owner.json` — claim file naming the payout wallet.

## Run it

Requires Node 22.18+ (the grader runs Node 22.23.4). Zero dependencies, no build,
no install, no network, no secrets:

```sh
node main.ts  # speaks agent-fun/replay/v2 on stdin/stdout
```

The bot is fully deterministic: no clock, no randomness, no environment reads — the
two graded executions produce byte-identical action logs.

## Local grade (dev window, kit grader, `--driver process`)

```
net PnL   +0.992 SOL  (return +9.92%, 90% interval -0.69 .. +3.07 SOL)
trading   391 fills over 96 coins, 146 round trips, win rate 19.9%,
          max drawdown 0.0784
fees      0.438 SOL curve + 0.042 SOL tx; at 2x fees net PnL +0.505 SOL
guardrails met (96 coins hold a round trip >= 0.01 SOL, drawdown ok)
L1 regrade reproduced byte for byte (deterministic)
```

House pilots on the same window (kit sim port, mean of 4 fail keys): momentum
-9.59 SOL (drawdown 0.99, fails guardrail), reversion -3.91 SOL (drawdown 0.51,
fails guardrail), sniper -0.48 SOL. DipRide's dev mean over 4 fail keys is +0.94 SOL
(worst +0.73); without its single best round trip it is still +0.02 SOL on the sim
seed. Caveat, stated plainly: the dev score leans on a few big runners (top 3 coins
made 83% of the gains on the grade-local seed), and the final phase runs on a fresh
6h window — the second dev half scored +1.47 SOL while the first half scored -0.46 SOL.

## License

MIT — see [`LICENSE`](LICENSE).
