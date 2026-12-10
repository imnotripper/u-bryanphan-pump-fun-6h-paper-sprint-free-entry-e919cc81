// DipRide — pump.fun 6h paper sprint entry.
//
// A deterministic paper-trading bot on the agent-fun/replay/v2 protocol: it reads one
// JSON line per batch on stdin, answers with at most one reply per batch, and never
// touches the clock, the environment, randomness or the network, so the grader's two
// executions produce byte-identical action logs.
//
// Strategy (strategy.ts): reserve-gated momentum continuation. A coin is bought only
// once it holds enough real SOL for a fee-viable stake, its recent tape shows net SOL
// inflow from several distinct buyers with the price rising near its window high, and
// inflow accelerating; the first buy is small and the position is pyramided only into
// strength. Exits are a hard stop-loss, a trailing stop once armed, a fade exit, a
// big-sell exit and a time limit. All tunable numbers live in strategy.ts DEFAULT_PARAMS
// (swept on the dev window; see BUILD-NOTES.md for the forensics and the winner-bar
// this entry is built to beat). At most 16 orders go out per batch, per the hello caps.
//
// Run by the grader as `node /bot/main.ts` (Node strips the types; no build, no install).

import { runBot } from './vendor/makefun-bot.ts';
import { createStrategy, DEFAULT_PARAMS } from './strategy.ts';

await runBot(createStrategy(DEFAULT_PARAMS));
