# Token Radar — pre-token protocols priced by live peer multiples

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/LiJie2006/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/LiJie2006/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Entry for make.fun bounty **"Build the best token launch radar"**
(`token-radar-01`, $1,325, 10 places, closes **Mon Dec 14, 2026, 10:00 AM UTC**).
Bounty page: https://make.fun/bounty/token-radar-01

## What it is

A dashboard that ranks the protocols in DefiLlama's sealed snapshot which
**record no token yet** — the ones a launch would still be ahead of — by an
implied value, and shows a concrete farm plan for each one.

- **Board:** 198 pre-token protocols, ranks 1–198, all 40 watchlist slugs
  covered plus 158 early ones below the $50M watchlist floor.
- **Detail view:** every protocol — model breakdown, live peers in its
  category, and its 6-step farm plan with cost and time.
- **Filters:** search, category, chain, watchlist-only, minimum TVL, sort by
  implied value / TVL / 7-day growth / age / name.
- **Method view:** the pricing formula and the peer-multiple table.
- **Live-token comps:** the 24 largest protocols whose token already trades,
  at the market's own values — never ranked, they are the comparables.

## Ranking method (model `peer-multiple-1`)

A pre-token protocol is worth what the market already pays for the same kind
of business. For each category, the multiple is the **median market-cap / TVL**
of the live-token protocols in that category, taken from the same sealed
snapshot. Categories with fewer than 3 live peers use the global median
(0.21×). Multiples are clamped to 0.05–2.50×.

```
implied = TVL × peerMultiple × growth × maturity × breadth
growth   = 1 + clamp(7d change, −50%, +100%) / 100 × 0.60
maturity = 0.70 + 0.30 × min(age, 1095d) / 1095d   (unknown age: 0.85)
breadth  = 1 + 0.05 × min(chains − 1, 4)
```

No protocol name is special-cased: the same function scores every row.
Rankable = records no token (`mcap_usd`, `gecko_id`, `symbol` all null) and
not a wrapped / staked / bridged product, not a CEX, not a versioned pool,
not an exchange-named product — the house watchlist rule applied to the
whole snapshot. Top of the board on the sealed snapshot:

| Rank | Protocol | TVL | Implied value |
| --- | --- | --- | --- |
| 1 | Steakhouse Financial | $2.75B | $592M |
| 2 | Sentora (curator) | $2.76B | $558M |
| 3 | Gauntlet | $1.58B | $355M |
| 4 | Veda | $1.56B | $333M |
| 5 | USDD | $1.06B | $167M |

Implied value is this entry's own claim from the snapshot's figures. It is
**not** a prediction that a token will be issued, or when. "Records no token"
means the DefiLlama record carries none — that record is not proof it has none.

## Data sources

- **Sealed snapshot** `input/snapshot.json` (from the bounty kit): DefiLlama
  `https://api.llama.fi/protocols`, fetched 2026-11-14T01:18:33Z; 758 protocols
  at ≥ $5M TVL, `as_of` 2026-11-14, watchlist floor $50M. The snapshot is
  fixed — the program and the grader read the same bytes.
- **No live data, no paid APIs, no funds, no wallet keys.** The dashboard is
  fully static and renders with no network; the only data file is the
  snapshot. `data.js` is generated from the board at build time.
- `vendor/makefun-board.ts` is the kit's dossier library, copied verbatim.

## How to run (verify)

Requires Node.js 22.18 or later (tested on Node v24.22.1). Standard library
only — nothing to install.

```sh
# from this directory
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

That writes `out/board.json` (198 rows), `out/data.js`, `out/dashboard/`,
`out/screenshots/` and `out/dossier.json`. Then open the dashboard:

```sh
# serve out/ locally (any static server) and open dashboard/index.html,
# or open out/dashboard/index.html directly in a browser.
python3 -m http.server 8130 --directory out
# → http://localhost:8130/dashboard/
```

Deep links: `#/p/<slug>` opens a protocol's detail view;
`?cat=Dexs&watch=1` etc. preset the filters (see `dashboard/app.js`).

### Verification (2026-12-06, this machine)

- `node main.ts` exits 0; board has 198 rows, ranks exactly 1–198,
  `implied_value_usd` non-increasing with rank, all 40 watchlist slugs
  present, every row has 6 farm steps of 20–600 chars.
- Ran twice to two output dirs; `board.json`, `data.js` and `dossier.json`
  are byte-identical across runs (deterministic, as the grader requires).
- Dashboard source: `index.html` + `app.css` + `app.js` = ~20 KB total,
  inside the 64 KB dossier text cap; no `http://`/`https://` in any
  dashboard file (checked); page renders from local files with no network.
- Screenshots (3, in `screenshots/`): board, detail view, filtered view —
  taken in headless Chromium at 1280×900, each under 512 KiB.

## Layout

```
main.ts                  Node 22 entrypoint (root, as the bounty requires)
lib/model.ts             peer-multiple model, farm plans, board builder
dashboard/index.html     page shell
dashboard/app.css        styling
dashboard/app.js         board / detail / method / live views, filters, routing
vendor/makefun-board.ts  kit library that writes dossier.json (verbatim)
screenshots/              1-board.png, 2-detail.png, 3-filtered.png
LICENSE                  MIT (SPDX-License-Identifier: MIT)
README.md                this file
```

## What L must do to submit (NOT done — needs L)

Nothing below has been done. Do not submit without L's confirmation.

1. **Decide the account.** L already has a make.fun account
   (@quiet-marten-71-4542, Google sign-in). Entries go in under that account.
2. **Solana wallet (required for this escrow bounty).** Create a keypair,
   link it to the account, and keep the keypair file private (`chmod 600`).
   The wallet signs the entry and is the payout wallet if the entry wins.
   No wallet has been created here.
3. **GitHub repository (or source bundle).** Create a public repo *after*
   2026-11-14, push this entry, add the make.fun README badges and About
   (`makefun` topic + make.fun website), and prove ownership — either link
   L's GitHub account to make.fun, or commit `.makefun/owner.json` with the
   wallet address. Alternatively enter as a source bundle via the kit's
   `init` (which must run in a fresh repo *before* any entry file is added,
   from the session that builds it).
4. **Transcripts.** The entry must be bundled with the agent sessions that
   built it (`node cli/makefun.mjs bundle …` from the kit). This build was
   done by a subagent; the top-level agent must bundle its own session plus
   this subagent's session before submitting, and run the kit's
   `check --kit . --repo … --transcripts …` until it passes.
5. **Submit** (at most 5/day, 10 total; the last submission before the
   deadline is final):
   `node cli/makefun.mjs submit --competition token-radar-01 --repo-url … --commit <sha> --title "…" --bundle transcripts.tar.gz --keypair wallet.json`
   — from inside the unpacked kit. Then follow status with `status`.
6. **If it wins:** claim the USDC prize from the escrow to the signing
   wallet within the claim window.

## Known limits

- The kit's starter screenshots were replaced with fresh ones of this
  dashboard; the starter model was replaced with the peer-multiple model
  above (the starter is a house reference dashboard — submitting it
  unchanged would be an ordinary entry of the field and a duplicate).
- The bounty already has 52,116 submissions; the field is large and the
  final heat screens at place 40 of the dev ladder. This entry is built to
  be valid and competitive, not guaranteed to place.
