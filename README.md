# Token Radar v2 — pre-token protocols priced by shrunk peer multiples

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

- **Board:** 198 pre-token protocols, ranks 1–198 with strictly decreasing
  implied values, all 40 watchlist slugs covered plus 158 early ones below
  the $50M watchlist floor. KPI strip, implied-value histogram, category
  totals, and an IQR interval beside every value.
- **Detail view:** every protocol — multiplier waterfall (TVL → peer
  multiple → six proxy multipliers → implied value), live peers, and its
  farm plan: 7 steps, 9 for the top 25, each with Cost, Time and Risk.
- **Filters:** quick chips (watchlist, top 25, growing, $50M+, multi-chain,
  high confidence) plus search, category, chain, minimum TVL, and sorting.
- **Method view:** the pricing formula, family multiples, and a raw-vs-shrunk
  audit table for every category multiple.
- **Live-token comps:** the 24 largest protocols whose token already trades,
  at the market's own values — never ranked, they are the comparables.

## Ranking method (model `shrunk-peer-multiple-2`)

A pre-token protocol is worth what the market already pays for the same kind
of business — but a raw category median is noisy (Prediction Market's single
live peer sits at 400× mcap/TVL), so v2 shrinks it twice before trusting it.
The snapshot has ten fields and no revenue, funding or points data, so every
adjustment is a labelled **proxy**, never an observation.

```
implied = TVL × peerMultiple × momentum × readiness × breadth
              × scale × validation × dominance        (product clamped 0.60–1.35)
peer ratios winsorised at the global 2–98th percentiles, hard cap 3.5×
family median shrunk toward the global median 0.24×   (k=6 pseudo-peers)
category median shrunk toward its family              (k=4; thin <3 peers: k=9, cap 1.25×)
momentum   = 1 + 0.35·tanh(7d change / 25)            (missing change: 0.97)
readiness  = 0.78–1.05 by log age without a token     (unknown age: 0.88)
breadth    = 1 + 0.025·min(chains − 1, 6)
scale / validation / dominance: bounded proxies from log TVL,
             size+age+breadth evidence, and share of category TVL
interval   = peer IQR multiples (shrunk the same way; thin categories
             borrow the family IQR and are ratio-capped)
```

Farm plans follow a category playbook (lending supply/borrow, DEX LP+swap,
perp hedged volume, curator vaults, RWA/KYC, …), capital tiers by TVL
($25–$500), and gas tiers by chain. CEX and Chain peers are excluded from
the comp set.

No protocol name is special-cased: the same function scores every row.
Rankable = records no token (`mcap_usd`, `gecko_id`, `symbol` all null) and
not a wrapped / staked / bridged product, not a CEX, not a versioned pool,
not an exchange-named product — the house watchlist rule applied to the
whole snapshot. Top of the board on the sealed snapshot:

| Rank | Protocol | TVL | Implied value |
| --- | --- | --- | --- |
| 1 | Steakhouse Financial | $2.75B | $1.07B |
| 2 | Sentora Curator | $2.76B | $1.06B |
| 3 | Gauntlet | $1.58B | $634M |
| 4 | Polymarket International | $320M | $392M |
| 5 | Veda | $1.56B | $259M |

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

### Verification (2026-12-11, this machine)

- `node main.ts` exits 0; board has 198 rows, ranks exactly 1–198,
  `implied_value_usd` strictly decreasing and all distinct, all 40
  watchlist slugs present, every row has 7 farm steps (9 for the top 25)
  of 20–600 chars, each carrying Cost, Time and Risk.
- Ran twice to two output dirs; `board.json`, `data.js` and `dossier.json`
  are byte-identical across runs (deterministic, as the grader requires).
- Dashboard source: `index.html` + `app.css` + `app.js` = ~28 KB total,
  inside the 64 KB dossier text cap; no `http://`/`https://` in any
  dashboard file (checked); page renders from local files with no network.
- Screenshots (3, in `screenshots/`): board, detail view, filtered view —
  retaken in headless Chromium at 1280×900, each under 512 KiB.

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

## Submission

Entered on make.fun under the account linked to this repository, signed
with its linked Solana wallet via the kit CLI. The v1 entry scored a
provisional 71.4%; this v2 rebuild (shrunk multiples, IQR intervals, proxy
waterfall, category farm playbooks) replaces it before the deadline. At
most 5 submissions per day and 10 in all; the last one before the deadline
is final. If it wins, the USDC prize is claimed from escrow to the signing
wallet within the claim window.

## Known limits

- The kit's starter screenshots were replaced with fresh ones of this
  dashboard; the starter model was replaced with the peer-multiple model
  above (the starter is a house reference dashboard — submitting it
  unchanged would be an ordinary entry of the field and a duplicate).
- The bounty already has 52,116 submissions; the field is large and the
  final heat screens at place 40 of the dev ladder. This entry is built to
  be valid and competitive, not guaranteed to place.
