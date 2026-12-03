// Senja Market Tycoon — the game's rules and state, with no drawing and
// no browser in it. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sounds, announcements) without the
// world knowing about screens or sound. The simulation is deterministic:
// the same seed and the same player actions give the same market.
import {
  BUILDINGS, DAYS, DAY_SECONDS, EVENTS,
  SCREEN_FINAL, SCREEN_LEDGER, SCREEN_PLAY, SLOTS, SLOT_COUNT, START_CASH,
  UPGRADE_COST,
} from './config.js';
import { createRandom } from './random.js';
import {
  arrivalInterval, demandForPrice, earningsMult, footfallMult, netWorth,
  priceCap, priceFloor, stallValue, upkeepOf, wagesFor,
} from './economy.js';
import { EV_CUSTOMER_ANGRY, EV_CUSTOMER_BOUGHT, spawnCustomer, updateCustomers } from './customers.js';
import { hireStaff } from './staff.js';
import { STAFF } from './config.js';

export const EV_DAY_END = 16;
export const EV_GAME_END = 32;
export const EV_BUILT = 64;
export const EV_UPGRADED = 128;
export const EV_HIRED = 256;
export const EV_EVENT = 512;

export function createGame(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    screen: 'title',
    cash: START_CASH,
    day: 1,
    dayTime: 0, // seconds into the current day
    dayRevenue: 0,
    dayUpkeep: 0,
    dayWages: 0,
    dayEvent: 'none',
    dayEventText: '',
    weather: 'clear',
    powerOutUntil: 0, // dayTime until which the power cut lasts
    reputation: 50,
    stalls: new Array(SLOT_COUNT).fill(null),
    customers: [],
    coins: [],
    guestLog: [],
    ledger: [], // one entry per finished day
    staff: { cook: 0, server: 0, cleaner: 0 },
    staffHired: 0,
    nextCustomerId: 1,
    spawnTimer: 2,
    spawnBoost: 0,
    selectedSlot: -1, // slot picked in the build menu
    selectedBuilding: 'food', // keyboard-selected building type (keys 1-5)
    panel: null, // 'build' | 'stall' | 'staff' | 'guests' | 'howto' | null
    panelSlot: -1,
    speed: 1, // 1x, 2x, 3x
    paused: false,
    muted: false,
    time: 0, // total animation time (visual only, not part of the sim)
    totalRevenue: 0,
    totalVisitors: 0,
    happyCount: 0,
    angryCount: 0,
    best: 0,
    finalNetWorth: 0,
    finalRank: null,
  };

  function reset() {
    const fresh = createGame(seed);
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    state.screen = SCREEN_PLAY;
    rollDay(state, random, true);
  }

  function startGame() {
    reset();
  }

  // ---- building ---------------------------------------------------------

  function buildStall(slotIndex, type) {
    if (slotIndex < 0 || slotIndex >= SLOT_COUNT) return false;
    if (state.stalls[slotIndex]) return false;
    const def = BUILDINGS[type];
    if (!def || state.cash < def.cost) return false;
    state.cash -= def.cost;
    state.stalls[slotIndex] = {
      type, level: 1, price: def.price, earned: 0, served: 0, serving: false,
      smoke: 0, glow: 0,
    };
    return true;
  }

  function upgradeStall(slotIndex) {
    const stall = state.stalls[slotIndex];
    if (!stall || stall.level >= 3) return false;
    const cost = UPGRADE_COST[stall.level + 1];
    if (state.cash < cost) return false;
    state.cash -= cost;
    stall.level += 1;
    return true;
  }

  function setPrice(slotIndex, delta) {
    const stall = state.stalls[slotIndex];
    if (!stall) return false;
    const cap = priceCap(stall.type, stall.level);
    const floor = priceFloor(stall.type);
    const next = Math.max(floor, Math.min(cap, stall.price + delta));
    if (next === stall.price) return false;
    stall.price = next;
    return true;
  }

  function demolishStall(slotIndex) {
    const stall = state.stalls[slotIndex];
    if (!stall) return false;
    state.cash += Math.round(stallValue(stall) * 0.5);
    state.stalls[slotIndex] = null;
    state.customers = state.customers.filter((c) => c.stall !== slotIndex);
    return true;
  }

  function hire(key) {
    return hireStaff(state, key);
  }

  // ---- days, weather, events --------------------------------------------

  function rollDay(s, rnd, first) {
    rollDayFor(s, rnd, first);
  }

  function endDay() {
    const upkeep = Math.round(state.stalls.reduce((sum, s) => sum + (s ? upkeepOf(s) : 0), 0)
      * (state.dayEvent === 'hike' ? 1.5 : 1));
    const wages = wagesFor(state.staff, STAFF);
    let eventNet = 0;
    let eventNote = '';
    if (state.dayEvent === 'critic') {
      const good = state.reputation >= 55 || state.stalls.some((s) => s && s.level >= 2);
      if (good) {
        eventNet = 80;
        state.reputation = Math.min(100, state.reputation + 8);
        eventNote = 'Critic loved it! +$80, +8 rep';
      } else {
        state.reputation = Math.max(0, state.reputation - 5);
        eventNote = 'Critic was unimpressed. -5 rep';
      }
    } else if (state.dayEvent === 'power') {
      eventNote = 'Power cut: lost the early evening';
    } else if (state.dayEvent === 'hike') {
      eventNote = 'Supplier hike: upkeep x1.5';
    }
    const net = state.dayRevenue - upkeep - wages + eventNet;
    state.cash += -upkeep - wages + eventNet;
    state.totalRevenue += state.dayRevenue;
    state.ledger.push({
      day: state.day, weather: state.weather, revenue: state.dayRevenue,
      upkeep: Math.round(upkeep), wages, eventNet, eventNote, net: Math.round(net),
    });
    state.dayUpkeep = Math.round(upkeep);
    state.dayWages = wages;
    state.customers = [];
    state.coins = [];
    if (state.day >= DAYS) {
      state.finalNetWorth = netWorth(state.cash, state.stalls);
      state.finalRank = null; // filled by the caller via rankFor
      state.screen = SCREEN_FINAL;
      return EV_GAME_END;
    }
    state.day += 1;
    rollDay(state, random, false);
    state.screen = SCREEN_LEDGER;
    return EV_DAY_END;
  }

  // ---- the fixed step -----------------------------------------------------

  function step(dt) {
    let events = 0;
    if (state.screen !== SCREEN_PLAY || state.paused) return events;
    state.time += dt;
    state.dayTime += dt * state.speed;
    const dtSim = dt * state.speed;

    // Customers arrive while the power is on.
    if (state.dayTime > state.powerOutUntil) {
      state.spawnTimer -= dtSim;
      if (state.spawnTimer <= 0) {
        const built = state.stalls.filter(Boolean).length;
        const interval = arrivalInterval(built, state.weather, state.day, state.reputation);
        if (Number.isFinite(interval)) {
          spawnCustomer(state, random);
          state.totalVisitors += 1;
          state.spawnTimer += interval * (0.8 + random() * 0.4);
          if (state.spawnBoost > 0) {
            state.spawnBoost -= 1;
            state.spawnTimer = Math.min(state.spawnTimer, 0.4);
          }
        } else {
          state.spawnTimer = 1;
        }
      }
    }

    const custEvents = updateCustomers(state, dtSim, random);
    events |= custEvents;
    if (custEvents & EV_CUSTOMER_BOUGHT) state.happyCount += 1;
    if (custEvents & EV_CUSTOMER_ANGRY) state.angryCount += 1;

    // Coin particles fly to the till.
    for (const coin of state.coins) coin.t += dt * 2.2;
    state.coins = state.coins.filter((c) => c.t < 1);

    // Stall glow / smoke while serving.
    for (const stall of state.stalls) {
      if (!stall) continue;
      if (stall.serving) {
        stall.glow = Math.min(1, stall.glow + dt * 3);
        stall.smoke = Math.min(1, stall.smoke + dt * 1.5);
      } else {
        stall.glow = Math.max(0, stall.glow - dt * 2);
        stall.smoke = Math.max(0, stall.smoke - dt);
      }
    }

    if (state.dayTime >= DAY_SECONDS) {
      events |= endDay();
    }
    return events;
  }

  // ---- helpers the UI and the self-test use --------------------------------

  function demandOf(slotIndex) {
    const stall = state.stalls[slotIndex];
    if (!stall) return 0;
    return demandForPrice(stall.price, BUILDINGS[stall.type].price);
  }

  function builtCount() {
    return state.stalls.filter(Boolean).length;
  }

  function todayNet() {
    return state.dayRevenue;
  }

  function footfall() {
    return footfallMult(state.weather, state.day, state.reputation);
  }

  function stageBoostAt(slotIndex) {
    return earningsMult(slotIndex, state.stalls, SLOTS);
  }

  return {
    state, reset, startGame, step,
    buildStall, upgradeStall, setPrice, demolishStall, hire,
    demandOf, builtCount, todayNet, footfall, stageBoostAt,
    rollDay, endDay,
  };
}

/** Roll the weather and event for a fresh day (exported for the self-test). */
export function rollDayFor(state, random, first) {
  const roll = random();
  state.weather = roll < 0.2 ? 'rain' : roll < 0.32 ? 'festival' : 'clear';
  state.dayEvent = 'none';
  state.dayEventText = '';
  state.powerOutUntil = 0;
  if (!first) {
    const er = random();
    if (er < 0.12) { state.dayEvent = 'critic'; state.dayEventText = EVENTS.critic.label; }
    else if (er < 0.22) { state.dayEvent = 'power'; state.dayEventText = EVENTS.power.label; state.powerOutUntil = DAY_SECONDS * 0.4; }
    else if (er < 0.34) { state.dayEvent = 'hike'; state.dayEventText = EVENTS.hike.label; }
  }
  state.dayRevenue = 0;
  state.dayTime = 0;
  state.spawnTimer = 1.5;
}
