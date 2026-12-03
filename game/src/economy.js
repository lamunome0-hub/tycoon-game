// The market's money rules, as pure functions with no state: how a price
// changes demand, what a stall costs to run, what staff cost, and what the
// whole market is worth. world.js calls these; the self-test checks them.
import {
  BUILDINGS, CLEANER_REP, COOK_SPEED, CUSTOMER, PRICE_CAP_MULT,
  SERVER_EXTRA_SEATS, STAGE_BOOST, STAGE_RADIUS, UPGRADE_SERVE, WEATHER,
  WEEKEND_MULT,
} from './config.js';

/** Demand multiplier for a stall's current price: charging above the base
 * price thins the crowd, charging below it pulls them in. */
export function demandForPrice(price, basePrice) {
  const ratio = price / basePrice;
  return Math.max(0.35, Math.min(1.8, Math.pow(1 / ratio, 0.7)));
}

/** Highest price a stall of this level may charge. */
export function priceCap(type, level) {
  return Math.round(BUILDINGS[type].price * PRICE_CAP_MULT[level]);
}

/** Lowest price a stall may charge (half its base price). */
export function priceFloor(type) {
  return Math.max(1, Math.round(BUILDINGS[type].price * 0.5));
}

/** Seconds to serve one customer at a stall, given its level and cooks. */
export function serveTime(type, level, cooks) {
  const base = BUILDINGS[type].serve * UPGRADE_SERVE[level];
  return base * Math.pow(COOK_SPEED, cooks);
}

/** How many customers a stall serves at once, given its level and servers. */
export function seats(type, level, servers) {
  if (type === 'stage') return 0;
  return 1 + (level >= 2 ? 1 : 0) + servers * SERVER_EXTRA_SEATS;
}

/** Nightly upkeep of one stall (before the day's event multiplier). */
export function upkeepOf(stall) {
  return BUILDINGS[stall.type].upkeep * stall.level;
}

/** Nightly wages, computed from the staff counts and the staff table. */
export function wagesFor(staff, staffTable) {
  let total = 0;
  for (const key of Object.keys(staffTable)) total += (staff[key] || 0) * staffTable[key].wage;
  return total;
}

/** Resale value of one stall: 60% of what was paid for it and its upgrades. */
export function stallValue(stall) {
  let paid = BUILDINGS[stall.type].cost;
  if (stall.level >= 2) paid += 150;
  if (stall.level >= 3) paid += 300;
  return Math.round(paid * 0.6);
}

/** Is this stall close enough to a Music Stage to earn the boost? */
export function nearStage(stallIndex, stalls, slots) {
  const a = slots[stallIndex];
  for (let i = 0; i < stalls.length; i += 1) {
    const other = stalls[i];
    if (!other || other.type !== 'stage' || i === stallIndex) continue;
    const b = slots[i];
    const dx = (a.x + a.w / 2) - (b.x + b.w / 2);
    const dy = (a.y + a.h / 2) - (b.y + b.h / 2);
    if (Math.sqrt(dx * dx + dy * dy) <= STAGE_RADIUS) return true;
  }
  return false;
}

/** Earnings multiplier for a stall: 1, or the stage boost when near a stage. */
export function earningsMult(stallIndex, stalls, slots) {
  return nearStage(stallIndex, stalls, slots) ? STAGE_BOOST : 1;
}

/** Footfall multiplier for the day: weather x weekend x reputation. */
export function footfallMult(weatherKey, day, reputation) {
  const weather = WEATHER[weatherKey].mult;
  const weekend = day % 7 === 6 || day % 7 === 0 ? WEEKEND_MULT : 1;
  const rep = 0.6 + (reputation / 100) * 0.9; // rep 0 -> 0.6x, rep 100 -> 1.5x
  return weather * weekend * rep;
}

/** Seconds between customer arrivals right now. */
export function arrivalInterval(stallCount, weatherKey, day, reputation) {
  if (stallCount === 0) return Infinity;
  const base = CUSTOMER.baseInterval / Math.sqrt(stallCount);
  const interval = base / footfallMult(weatherKey, day, reputation);
  return Math.max(CUSTOMER.minInterval, interval);
}

/** Reputation gained when a happy customer leaves (cleaners help). */
export function happyRepGain(cleaners) {
  return CUSTOMER.happyRep + cleaners * CLEANER_REP;
}

/** Net worth: cash on hand plus the resale value of every stall. */
export function netWorth(cash, stalls) {
  let value = cash;
  for (const stall of stalls) if (stall) value += stallValue(stall);
  return value;
}
