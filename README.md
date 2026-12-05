# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/devSlow/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/devSlow/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: every pre-token DeFi protocol in a frozen DefiLlama snapshot,
ranked by an implied value computed from the snapshot's own figures.

## The model (radar-2)

```
implied = round( tvl_usd
  x category multiple
  x (1 + clamp(change_7d, -60, 120) / 100 x 0.5)
  x (0.6 + min(age_days, 1095) / 1095 x 0.4)
  x (1 + 0.03 x min(chains - 1, 5)) )
```

- **Category multiple**: the median market-cap/TVL of the live-token protocols in the
  same category, computed from this snapshot. A category with fewer than 3 live
  comparables uses the overall live median. Clamped to 0.05..1.00.
- **Growth**: the protocol's 7-day TVL change, clamped to -60%..+120%.
- **Maturity**: age since first listing, the best record of how long a protocol has
  run with no token; unknown age counts as 365 days.
- **Chain breadth**: up to +15% for protocols live on more chains.

The board ranks every protocol that passes the watchlist's own token-launch-candidate
test — pre-token, not a bridge, wrapped, staked or exchange product, not a versioned
pool — at any TVL. Snapshot 2026-11-14: 758 protocols, 40 on the watchlist, **198 rows
scored (138 below the $50M floor)**, 24 live-token protocols set aside. No protocol
name is ever special-cased.

## The dashboard

`dashboard/` is a static page (no framework, no network): a sortable, filterable
board (search, category, chain, watchlist-only, pre-token/live tabs), a detail view
per protocol with the model's own inputs and a 6-step farm plan, and a model panel
that states the formula and the category multiples. The page recomputes each row's
implied value from the snapshot figures and checks it against `board.json`.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
# or bare: reads $MAKEFUN_INPUT_DIR/snapshot.json (input/snapshot.json if unset)
```

Node 22, standard library only. Writes `board.json`, `data.js`, `dashboard/`,
`screenshots/` and `dossier.json` to the output directory. Deterministic: run it
twice and the bytes are identical.

## Files

- `main.ts` — entrypoint: reads the snapshot, scores the board, writes the output.
- `lib/model.ts` — the model, the board, the farm plans, the snapshot parser.
- `dashboard/` — `index.html`, `app.css`, `app.js` (the page, dark theme).
- `screenshots/` — board, detail, filtered views, 1440x900.
- `vendor/makefun-board.ts` — the dossier builder, vendored from the kit.
- `LICENSE` — MIT.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rsen9x61&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
