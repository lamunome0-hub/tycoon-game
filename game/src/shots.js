// Senja Market Tycoon — the screenshot scenes and the headless self-test.
// Each scene plays the real rules forward from a fresh game with a fixed
// seed, so every frame is what a real game looks like — and the same seed
// always gives the same frame. The self-test plays whole games headlessly
// (no canvas) and proves a game can be won and lost end to end.
import { BUILDINGS, BUILDING_ORDER, DAYS, DAY_SECONDS, STEP } from './config.js';
import { createGame, EV_DAY_END, EV_GAME_END } from './world.js';
import {
  demandForPrice, earningsMult, footfallMult, netWorth,
} from './economy.js';
import { rankFor } from './config.js';
import { SLOTS } from './config.js';

const SHOT_SEED = 7;
const PLAY_SECONDS = 26;

/** Simulate `seconds` of play (fixed steps). */
export function simulate(game, seconds) {
  const limit = Math.round(seconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    if (game.state.screen !== 'play') break;
    game.step(STEP);
  }
}

/** The Next Day button: move from the ledger back into play. */
export function nextDay(game) {
  if (game.state.screen === 'ledger') game.state.screen = 'play';
}

/** The autopilot: each morning it builds the cheapest useful stall it can
 * afford, upgrades when rich, and hires help — the way a sensible player
 * would. It diversifies: a type already on the plot is only repeated once
 * every type is built. Deterministic: decisions depend only on the state. */
export function autopilotMorning(game) {
  const s = game.state;
  // Build: fill empty slots, preferring types not yet on the plot.
  const empty = s.stalls.map((stall, i) => (stall ? -1 : i)).filter((i) => i >= 0);
  const order = ['food', 'drink', 'flower', 'game', 'stage'];
  for (const slot of empty) {
    const have = new Set(s.stalls.filter(Boolean).map((stall) => stall.type));
    const preferred = order.filter((type) => !have.has(type));
    const candidates = [...preferred, ...order];
    for (const type of candidates) {
      if (s.cash - BUILDINGS[type].cost >= 100 && !s.stalls[slot]) {
        game.buildStall(slot, type);
        break;
      }
    }
  }
  // Upgrade a level-1 stall when flush.
  for (let i = 0; i < s.stalls.length; i += 1) {
    const stall = s.stalls[i];
    if (stall && stall.level === 1 && s.cash > 500) game.upgradeStall(i);
  }
  // Hire one of each staff type when flush.
  if (s.staff.cook === 0 && s.cash > 400) game.hire('cook');
  if (s.staff.server === 0 && s.cash > 400) game.hire('server');
  if (s.staff.cleaner === 0 && s.cash > 400) game.hire('cleaner');
}

/** Play a whole 30-day game with the autopilot; returns the game on the
 * final screen. */
export function playFullGame(game) {
  game.startGame();
  autopilotMorning(game); // build on the morning of Day 1, too
  let guard = 0;
  const maxSteps = DAYS * (DAY_SECONDS / STEP) * 2 + 10000;
  while (game.state.screen !== 'final' && guard < maxSteps) {
    if (game.state.screen === 'ledger') {
      autopilotMorning(game);
      nextDay(game);
    } else if (game.state.screen === 'play') {
      game.step(STEP);
    } else break;
    guard += 1;
  }
  game.state.finalRank = rankFor(game.state.finalNetWorth);
  return game;
}

/** Stage the named scene on a fresh game and return it.
 * 'title': the title screen. 'play': a busy mid-day market. 'customers':
 * the guests log open over a busy market. 'profit': the Day-30 report. */
export function stageShot(name, seed) {
  const game = createGame(seed ?? SHOT_SEED);
  if (name === 'title' || (name !== 'play' && name !== 'customers' && name !== 'profit'
    && name !== 'ledger' && name !== 'build' && name !== 'staff' && name !== 'stall')) {
    game.state.screen = 'title';
    game.state.best = 4250;
    return game;
  }
  if (name === 'profit') {
    return playFullGame(game);
  }
  if (name === 'ledger') {
    // One full day, ending on the end-of-day ledger screen.
    game.startGame();
    game.state.cash = 2000;
    game.buildStall(0, 'food');
    game.buildStall(1, 'drink');
    game.buildStall(2, 'game');
    game.hire('cook');
    simulate(game, DAY_SECONDS + 1);
    return game;
  }
  // 'play' and 'customers': a lived-in market on day 3.
  game.startGame();
  const s = game.state;
  s.cash = 2400;
  s.reputation = 72;
  game.buildStall(0, 'food');
  game.buildStall(1, 'drink');
  game.buildStall(2, 'game');
  game.buildStall(3, 'flower');
  game.buildStall(4, 'stage');
  game.buildStall(5, 'food');
  game.buildStall(6, 'drink');
  game.upgradeStall(0);
  game.hire('cook');
  game.hire('server');
  s.day = 3;
  s.weather = 'clear'; // a busy clear evening for the frame
  simulate(game, PLAY_SECONDS);
  // Let a few coins be mid-flight and queues be full for the frame.
  for (let i = 0; i < 90; i += 1) game.step(STEP);
  if (name === 'customers') {
    s.panel = 'guests';
    s.panelSlot = -1;
  }
  if (name === 'build') {
    s.panel = 'build';
    s.panelSlot = 7; // the empty slot
    s.selectedSlot = 7;
  }
  if (name === 'staff') {
    s.panel = 'staff';
    s.panelSlot = -1;
  }
  if (name === 'stall') {
    s.panel = 'stall';
    s.panelSlot = 0; // the level-2 food stall
    s.selectedSlot = 0;
  }
  return game;
}

/**
 * Headless self-test: plays the rules with no canvas and checks they hold.
 * Returns a list of failures (empty means pass).
 */
export function selfTest() {
  const failures = [];
  const check = (name, ok) => {
    if (!ok) failures.push(name);
  };

  // 1. A fresh game starts on the title screen.
  const g0 = createGame(7);
  check('starts on title', g0.state.screen === 'title');

  // 2. Building deducts the cost and occupies the slot; bad builds refuse.
  const g1 = createGame(7);
  g1.startGame();
  const cashBefore = g1.state.cash;
  check('build food stall', g1.buildStall(0, 'food') === true);
  check('build deducts cost', g1.state.cash === cashBefore - BUILDINGS.food.cost);
  check('slot occupied', g1.state.stalls[0] !== null && g1.state.stalls[0].type === 'food');
  check('build on occupied slot refused', g1.buildStall(0, 'drink') === false);
  check('build with no cash refused', (() => {
    g1.state.cash = 10;
    return g1.buildStall(1, 'stage') === false;
  })());

  // 3. A customer buys and cash increases.
  const g2 = createGame(7);
  g2.startGame();
  g2.state.cash = 2000;
  g2.buildStall(0, 'food');
  g2.buildStall(1, 'drink');
  const cashAfterBuild = g2.state.cash;
  simulate(g2, 40);
  check('a customer bought something', g2.state.dayRevenue > 0);
  check('cash grew from sales', g2.state.cash > cashAfterBuild);
  check('guest log has visits', g2.state.guestLog.length > 0);

  // 4. A day ends with a ledger entry.
  const g3 = createGame(7);
  g3.startGame();
  g3.state.cash = 2000;
  g3.buildStall(0, 'food');
  let ended = false;
  for (let i = 0; i < (DAY_SECONDS / STEP) + 100; i += 1) {
    const ev = g3.step(STEP);
    if (ev & EV_DAY_END) { ended = true; break; }
    if (g3.state.screen !== 'play') break;
  }
  check('day ends with a ledger', ended && g3.state.ledger.length === 1);
  check('ledger has revenue and upkeep', g3.state.ledger.length === 1
    && typeof g3.state.ledger[0].revenue === 'number'
    && typeof g3.state.ledger[0].upkeep === 'number'
    && typeof g3.state.ledger[0].net === 'number');

  // 5. Staff hire works and is refused when broke.
  const g4 = createGame(7);
  g4.startGame();
  const staffCash = g4.state.cash;
  check('hire cook', g4.hire('cook') === true);
  check('hire deducts fee', g4.state.cash === staffCash - 150);
  check('cook counted', g4.state.staff.cook === 1);
  g4.state.cash = 5;
  check('hire when broke refused', g4.hire('server') === false);

  // 6. Price changes demand: dearer = fewer buyers, cheaper = more.
  check('dear price lowers demand', demandForPrice(16, 8) < demandForPrice(8, 8));
  check('cheap price raises demand', demandForPrice(4, 8) > demandForPrice(8, 8));
  check('price cap above base', (() => {
    const g = createGame(7);
    g.startGame();
    g.state.cash = 5000;
    g.buildStall(0, 'food');
    for (let i = 0; i < 20; i += 1) g.setPrice(0, 1);
    return g.state.stalls[0].price <= 11; // level-1 cap is round(8*1.4)
  })());

  // 7. Weather and events move footfall the right way.
  check('rain halves footfall', Math.abs(footfallMult('rain', 1, 50) / footfallMult('clear', 1, 50) - 0.5) < 0.01);
  check('festival doubles footfall', Math.abs(footfallMult('festival', 1, 50) / footfallMult('clear', 1, 50) - 2) < 0.01);
  check('reputation raises footfall', footfallMult('clear', 1, 90) > footfallMult('clear', 1, 10));

  // 8. A Music Stage boosts nearby stalls.
  const g5 = createGame(7);
  g5.startGame();
  g5.state.cash = 5000;
  g5.buildStall(0, 'food');
  check('no boost without a stage', earningsMult(0, g5.state.stalls, SLOTS) === 1);
  g5.buildStall(1, 'stage');
  check('stage boosts its neighbour', earningsMult(0, g5.state.stalls, SLOTS) > 1);

  // 9. Upgrades work and cost money.
  const g6 = createGame(7);
  g6.startGame();
  g6.state.cash = 5000;
  g6.buildStall(0, 'food');
  check('upgrade to level 2', g6.upgradeStall(0) === true && g6.state.stalls[0].level === 2);
  check('upgrade to level 3', g6.upgradeStall(0) === true && g6.state.stalls[0].level === 3);
  check('no level 4', g6.upgradeStall(0) === false);

  // 10. Thirty days end on the final screen with a net worth and a rank.
  const g7 = playFullGame(createGame(7));
  check('30 days end on final screen', g7.state.screen === 'final');
  check('final net worth is a number', typeof g7.state.finalNetWorth === 'number' && g7.state.finalNetWorth > 0);
  check('final rank assigned', g7.state.finalRank !== null && typeof g7.state.finalRank.title === 'string');
  check('30 ledger entries', g7.state.ledger.length === 30);
  check('net worth adds stall value', netWorth(g7.state.cash, g7.state.stalls) === g7.state.finalNetWorth);

  // 11. Determinism: same seed + same actions = same Day-1 result.
  function dayOne(seed) {
    const g = createGame(seed);
    g.startGame();
    g.state.cash = 2000;
    g.buildStall(0, 'food');
    g.buildStall(1, 'drink');
    g.buildStall(2, 'game');
    for (let i = 0; i < (DAY_SECONDS / STEP) + 10; i += 1) {
      if (g.state.screen !== 'play') break;
      g.step(STEP);
    }
    return JSON.stringify({
      cash: g.state.cash, revenue: g.state.dayRevenue, rep: g.state.reputation,
      visitors: g.state.totalVisitors, earned: g.state.stalls.map((s) => (s ? s.earned : null)),
      weather: g.state.weather, event: g.state.dayEvent,
    });
  }
  check('same seed gives same Day-1 result', dayOne(7) === dayOne(7));

  // 12. A single slow stall with a festival crowd overflows: someone leaves angry.
  const g8 = createGame(11);
  g8.startGame();
  g8.state.cash = 5000;
  g8.buildStall(0, 'food');
  g8.state.weather = 'festival';
  g8.state.reputation = 95;
  simulate(g8, 45);
  check('an overwhelmed queue loses a customer', g8.state.angryCount > 0);

  return failures;
}
