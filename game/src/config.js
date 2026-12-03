// Senja Market Tycoon — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const TOPBAR_H = 64;
export const STEP = 1 / 60; // fixed logic step, seconds

export const DAYS = 30; // a run lasts 30 market days
export const DAY_SECONDS = 45; // real seconds per day at 1x speed
export const START_CASH = 600; // the player's opening stake
export const SLOT_COUNT = 8;

// Screens the game can be on.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_LEDGER = 'ledger'; // end-of-day profit screen
export const SCREEN_FINAL = 'final'; // Day-30 report
export const SCREEN_PAUSED = 'paused';

// The buildable plot: 2 rows x 4 columns of slots.
export const SLOTS = [
  { x: 150, y: 168, w: 250, h: 168 },
  { x: 430, y: 168, w: 250, h: 168 },
  { x: 710, y: 168, w: 250, h: 168 },
  { x: 990, y: 168, w: 250, h: 168 },
  { x: 150, y: 372, w: 250, h: 168 },
  { x: 430, y: 372, w: 250, h: 168 },
  { x: 710, y: 372, w: 250, h: 168 },
  { x: 990, y: 372, w: 250, h: 168 },
];

// Building types. price = what one customer pays at level 1 (before the
// player's own price tweaks). serve = seconds to serve one customer.
// upkeep = paid every night. boost = Music Stage: every stall within this
// many pixels earns the boost multiplier.
export const BUILDINGS = {
  food: {
    key: 'food', name: 'Food Stall', short: 'FOOD', cost: 120,
    color: '#e2574c', dark: '#a83a33', light: '#ff8a70', price: 8,
    serve: 3.4, upkeep: 6, icon: '🍢', desc: 'Satay & snacks. Steady seller.',
  },
  drink: {
    key: 'drink', name: 'Drink Stall', short: 'DRINK', cost: 90,
    color: '#f2a541', dark: '#b97a1e', light: '#ffc46b', price: 5,
    serve: 2.2, upkeep: 4, icon: '🥤', desc: 'Iced tea & juice. Fast service.',
  },
  game: {
    key: 'game', name: 'Game Booth', short: 'GAME', cost: 200,
    color: '#7b61c9', dark: '#54409a', light: '#a68df0', price: 12,
    serve: 4.5, upkeep: 10, icon: '🎯', desc: 'Ring toss & darts. Big tickets.',
  },
  flower: {
    key: 'flower', name: 'Flower Stall', short: 'FLOWER', cost: 150,
    color: '#e87fb0', dark: '#b34a7d', light: '#ff9ec7', price: 10,
    serve: 3.0, upkeep: 7, icon: '🌸', desc: 'Bouquets. Loved by couples.',
  },
  stage: {
    key: 'stage', name: 'Music Stage', short: 'STAGE', cost: 350,
    color: '#4fc3f7', dark: '#2b7fb0', light: '#8fd8ff', price: 0,
    serve: 0, upkeep: 15, icon: '🎵', desc: 'Live music. Boosts nearby stalls.',
  },
};
export const BUILDING_ORDER = ['food', 'drink', 'game', 'flower', 'stage'];
export const STAGE_BOOST = 1.35; // earnings multiplier near a Music Stage
export const STAGE_RADIUS = 330;

// Upgrades: level 1 -> 2 -> 3. Cost grows; service gets faster and the
// price cap rises (a level-3 stall may charge up to 2x its base price).
export const UPGRADE_COST = { 2: 150, 3: 300 };
export const UPGRADE_SERVE = { 1: 1, 2: 0.75, 3: 0.55 };
export const PRICE_CAP_MULT = { 1: 1.4, 2: 1.7, 3: 2.0 };

// Staff. wage is paid every night; each hire has a concrete effect.
export const STAFF = {
  cook: {
    key: 'cook', name: 'Cook', icon: '👨‍🍳', hire: 150, wage: 25,
    desc: 'Serves 25% faster at every stall.',
  },
  server: {
    key: 'server', name: 'Server', icon: '🧑‍💼', hire: 120, wage: 20,
    desc: '+1 customer served at once per stall.',
  },
  cleaner: {
    key: 'cleaner', name: 'Cleaner', icon: '🧹', hire: 100, wage: 15,
    desc: 'Keeps the market spotless: +reputation.',
  },
};
export const STAFF_ORDER = ['cook', 'server', 'cleaner'];
export const COOK_SPEED = 0.75; // serve time multiplier per cook
export const SERVER_EXTRA_SEATS = 1; // extra simultaneous customer per server
export const CLEANER_REP = 0.35; // reputation points per happy customer, per cleaner

// Weather: footfall multiplier and the day's sky.
export const WEATHER = {
  clear: { mult: 1.0, label: 'Clear evening', icon: '🌙' },
  rain: { mult: 0.5, label: 'Rainy night', icon: '🌧️' },
  festival: { mult: 2.0, label: 'Festival night!', icon: '🎆' },
};
export const WEEKEND_MULT = 1.3; // Sat + Sun (days 6, 7, 13, 14, ...)

// Customers: how many arrive, how patient they are, what they pay.
export const CUSTOMER = {
  baseInterval: 2.6, // seconds between arrivals with 1 stall, rep 50, clear
  minInterval: 0.7,
  walkSpeed: 95,
  patience: 26, // seconds a customer waits in a queue before leaving angry
  happyRep: 0.5, // reputation gained per happy customer
  angryRep: -1.2, // reputation lost per angry customer
  names: [
    'Ayu', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fitri', 'Gilang', 'Hana',
    'Irfan', 'Joko', 'Kirana', 'Lestari', 'Made', 'Nadia', 'Putri', 'Raka',
    'Sari', 'Tono', 'Wulan', 'Yusuf', 'Zahra', 'Arif', 'Maya', 'Dimas',
  ],
  shirts: ['#e2574c', '#4fc3f7', '#8bc34a', '#f2a541', '#e87fb0', '#7b61c9', '#f5f0e6', '#5bc0be'],
};

// Events rolled at the start of each day (from day 2 on).
export const EVENTS = {
  none: { label: '', desc: '' },
  critic: { label: 'Food critic visits!', desc: 'Serve well and the review brings a crowd (+$80, +rep).' },
  power: { label: 'Power cut!', desc: 'The lights die for the first part of tonight. No sales until power returns.' },
  hike: { label: 'Supplier price hike', desc: 'Upkeep costs 1.5x tonight.' },
};

// Final ranks by net worth at the end of Day 30.
export function rankFor(netWorth) {
  if (netWorth >= 10000) return { title: 'Legend of the Night Market', stars: 5 };
  if (netWorth >= 5000) return { title: 'Tycoon of Senja', stars: 4 };
  if (netWorth >= 2500) return { title: 'Night Market Star', stars: 3 };
  if (netWorth >= 1000) return { title: 'Market Regular', stars: 2 };
  return { title: 'Street Vendor', stars: 1 };
}

export const PALETTE = {
  skyTop: '#1a1440', skyMid: '#3b2364', skyLow: '#7a3b5e', horizon: '#e8824a',
  ground: '#2c2140', plot: '#3a2d52', plotEdge: '#57437a', street: '#241a33',
  topbar: '#241a3d', topbarEdge: '#57437a', panel: '#2b2144', panelEdge: '#6b5296',
  text: '#f5efe2', muted: '#b8aed4', gold: '#f2c94c', green: '#7ddb8a', red: '#ff7a6b',
  slot: '#453763', slotEdge: '#6b5296',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'senja-market-tycoon.best';
