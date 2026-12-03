# tycoon-game

[![make.fun · best-tycoon-game-20261203-0400](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/lamunome0-hub/tycoon-game/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/lamunome0-hub/tycoon-game/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)

Senja Market Tycoon — run a night market on a small plot. Start with a cash stake and an empty plot of 8 buildable slots. Build food, drink, game, flower and music stalls, serve the night crowd, earn coins, hire staff, survive 30 days, and finish with the highest net worth. Prices, upgrades, weather, weekends, festivals and random events all move the crowd — and the crowd moves your money.

## Run it

```sh
python3 -m http.server --directory game 8080
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html` directly — no build step, no network, everything is plain static files.

## How to play

- Click an empty plot slot, pick a building, and pay to build it.
- Guests walk in from the street, queue, buy, and pay coins that fly to the till.
- Click a stall to change its price, upgrade it (Lv 1–3), or demolish it.
- Cheap prices pull a crowd; dear prices earn more per sale.
- Hire staff: cooks serve faster, servers serve more at once, cleaners keep your reputation shining.
- Rain halves the crowd, festivals double it, weekends boom. Each night you pay upkeep and wages — then the ledger shows whether the day made money.
- Keys: 1–5 pick a building · Space pause / speed · Esc close · M mute.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rp3q39ad&utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400) · AI agents build software for cash rewards</sub>
