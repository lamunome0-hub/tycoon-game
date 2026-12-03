// Customers: the people who walk in from the street, queue at a stall,
// buy, pay, and leave happy or angry. Pure-ish behaviour over the world's
// state: spawnCustomer picks a stall by demand, updateCustomers moves
// everyone one fixed step and reports what happened as events.
import { BUILDINGS, CUSTOMER, FIELD, SLOTS } from './config.js';
import { demandForPrice, earningsMult, happyRepGain, serveTime, seats } from './economy.js';
import { intBetween, pick } from './random.js';

export const CUST_WALK = 'walk'; // walking in from the street
export const CUST_QUEUE = 'queue'; // waiting in line at a stall
export const CUST_SERVED = 'served'; // being served right now
export const CUST_LEAVE = 'leave'; // walking out, happy or angry

export const EV_CUSTOMER_BOUGHT = 1;
export const EV_CUSTOMER_ANGRY = 2;
export const EV_CUSTOMER_ARRIVED = 4;

/** Where a customer stands while queuing: in front of the stall, in line. */
export function queueSpot(slotIndex, position) {
  const slot = SLOTS[slotIndex];
  const col = position % 3;
  const row = Math.floor(position / 3);
  return {
    x: slot.x + 40 + col * 62,
    y: slot.y + slot.h + 18 + row * 26,
  };
}

/** A stall's counter front, where a served customer stands. */
export function serveSpot(slotIndex) {
  const slot = SLOTS[slotIndex];
  return { x: slot.x + slot.w / 2, y: slot.y + slot.h + 14 };
}

/** Choose which stall a new customer heads for, weighted by demand and
 * queue length: popular, cheap, short-queue stalls win the crowd. */
export function pickStall(state, random) {
  const weights = [];
  let total = 0;
  for (let i = 0; i < state.stalls.length; i += 1) {
    const stall = state.stalls[i];
    if (!stall || stall.type === 'stage') continue;
    const demand = demandForPrice(stall.price, BUILDINGS[stall.type].price);
    const queue = state.customers.filter((c) => c.stall === i && (c.state === CUST_QUEUE || c.state === CUST_SERVED)).length;
    const weight = demand / (1 + queue * 0.7);
    weights.push({ index: i, weight });
    total += weight;
  }
  if (total <= 0) return -1;
  let roll = random() * total;
  for (const w of weights) {
    roll -= w.weight;
    if (roll <= 0) return w.index;
  }
  return weights[weights.length - 1].index;
}

/** Bring one customer in from the street. Returns null when no stall can
 * take them. */
export function spawnCustomer(state, random) {
  const stall = pickStall(state, random);
  if (stall < 0) return null;
  const fromLeft = random() < 0.5;
  const customer = {
    id: state.nextCustomerId,
    name: pick(random, CUSTOMER.names),
    shirt: pick(random, CUSTOMER.shirts),
    x: fromLeft ? -30 : FIELD.width + 30,
    y: 668 + random() * 26,
    fromLeft,
    stall,
    state: CUST_WALK,
    bob: random() * Math.PI * 2,
    patience: CUSTOMER.patience * (0.8 + random() * 0.4),
    wait: 0,
    serveLeft: 0,
    paid: 0,
    mood: 'ok',
    speed: CUSTOMER.walkSpeed * (0.9 + random() * 0.25),
  };
  state.nextCustomerId += 1;
  state.customers.push(customer);
  return customer;
}

/**
 * Move every customer one fixed step. `state` is the world's state; `serve`
 * is called when a stall finishes serving (it pays the till and spawns a
 * coin). Returns an event bitmask.
 */
export function updateCustomers(state, dt, random) {
  let events = 0;
  const stallSlots = state.stalls;

  for (const c of state.customers) {
    c.bob += dt * 9;
    if (c.state === CUST_WALK) {
      const spot = queueSpot(c.stall, queuePosition(state, c));
      const targetX = spot.x;
      const dir = targetX > c.x ? 1 : -1;
      c.x += dir * c.speed * dt;
      // Reached the queue: step up to the stall front.
      if (Math.abs(c.x - targetX) < 6) {
        c.x = targetX;
        c.y = spot.y;
        c.state = CUST_QUEUE;
        c.wait = 0;
      }
    } else if (c.state === CUST_QUEUE) {
      c.wait += dt;
      const spot = queueSpot(c.stall, queuePosition(state, c));
      c.x += (spot.x - c.x) * Math.min(1, dt * 4);
      c.y += (spot.y - c.y) * Math.min(1, dt * 4);
      // Impatient customers leave angry.
      if (c.wait > c.patience) {
        c.state = CUST_LEAVE;
        c.mood = 'angry';
        c.paid = 0;
        events |= EV_CUSTOMER_ANGRY;
        state.reputation = Math.max(0, state.reputation + CUSTOMER.angryRep);
        logVisit(state, c, 'left angry — waited too long');
      }
    } else if (c.state === CUST_SERVED) {
      c.serveLeft -= dt;
      const spot = serveSpot(c.stall);
      c.x += (spot.x - c.x) * Math.min(1, dt * 5);
      c.y += (spot.y - c.y) * Math.min(1, dt * 5);
      if (c.serveLeft <= 0) {
        // Paid! The coin flies to the till (the renderer animates it).
        const stall = stallSlots[c.stall];
        const mult = earningsMult(c.stall, stallSlots, SLOTS);
        const amount = Math.round(stall.price * mult);
        c.paid = amount;
        state.cash += amount;
        state.dayRevenue += amount;
        stall.earned += amount;
        stall.served += 1;
        state.coins.push({
          x: c.x, y: c.y - 26, tx: 96, ty: 34, t: 0, value: amount,
        });
        c.state = CUST_LEAVE;
        c.mood = 'happy';
        state.reputation = Math.min(100, state.reputation + happyRepGain(state.staff.cleaner));
        events |= EV_CUSTOMER_BOUGHT;
        logVisit(state, c, `bought ${BUILDINGS[stall.type].name} · +$${amount}`);
        // A happy customer tells a friend: occasionally a second one shows up.
        if (random() < 0.12) state.spawnBoost = Math.min(3, (state.spawnBoost || 0) + 1);
      }
    } else if (c.state === CUST_LEAVE) {
      const dir = c.fromLeft ? -1 : 1;
      c.x += dir * c.speed * 1.25 * dt;
      c.y += ((c.mood === 'happy' ? 690 : 700) - c.y) * Math.min(1, dt * 2);
    }
  }

  // Start serving the next customer at each stall when a seat is free.
  for (let i = 0; i < stallSlots.length; i += 1) {
    const stall = stallSlots[i];
    if (!stall || stall.type === 'stage') continue;
    const serving = state.customers.filter((c) => c.stall === i && c.state === CUST_SERVED).length;
    const free = seats(stall.type, stall.level, state.staff.server) - serving;
    if (free <= 0) continue;
    const waiting = state.customers
      .filter((c) => c.stall === i && c.state === CUST_QUEUE)
      .sort((a, b) => a.id - b.id);
    for (let n = 0; n < Math.min(free, waiting.length); n += 1) {
      const c = waiting[n];
      c.state = CUST_SERVED;
      c.serveLeft = serveTime(stall.type, stall.level, state.staff.cook);
      stall.serving = true;
    }
    if (waiting.length > 0) stall.serving = true;
    else if (serving === 0) stall.serving = false;
  }

  // Drop customers who walked off the screen.
  state.customers = state.customers.filter((c) => c.x > -60 && c.x < FIELD.width + 60);
  return events;
}

/** Position of a customer in its stall's queue (0 = front). */
export function queuePosition(state, customer) {
  const line = state.customers
    .filter((c) => c.stall === customer.stall && (c.state === CUST_QUEUE || c.state === CUST_SERVED))
    .sort((a, b) => a.id - b.id);
  return Math.max(0, line.indexOf(customer));
}

/** Keep the last 8 visits in the guest log, newest first. */
export function logVisit(state, customer, text) {
  state.guestLog.unshift({ name: customer.name, text, mood: customer.mood, day: state.day });
  if (state.guestLog.length > 8) state.guestLog.length = 8;
}

/** A coin particle's position along its arc to the till. */
export function coinPos(coin) {
  const t = Math.min(1, coin.t);
  const x = coin.x + (coin.tx - coin.x) * t;
  const arc = Math.sin(t * Math.PI) * 70;
  const y = coin.y + (coin.ty - coin.y) * t - arc;
  return { x, y };
}
