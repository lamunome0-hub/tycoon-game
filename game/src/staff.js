// Staff: hiring, wages and what each hire does for the market. The rules
// themselves live in economy.js; this module is the one place that changes
// the staff counts, so the world and the UI agree on what a hire costs.
import { STAFF } from './config.js';

/** Hire one staff member of `key`. Returns false when the market cannot
 * afford the hiring fee. */
export function hireStaff(state, key) {
  const def = STAFF[key];
  if (!def) return false;
  if (state.cash < def.hire) return false;
  state.cash -= def.hire;
  state.staff[key] = (state.staff[key] || 0) + 1;
  state.staffHired += 1;
  return true;
}

/** A short line describing what the current staff does right now. */
export function staffSummary(state) {
  const parts = [];
  if (state.staff.cook > 0) parts.push(`${state.staff.cook}x Cook — service ${Math.round((1 - Math.pow(0.75, state.staff.cook)) * 100)}% faster`);
  if (state.staff.server > 0) parts.push(`${state.staff.server}x Server — +${state.staff.server} served at once per stall`);
  if (state.staff.cleaner > 0) parts.push(`${state.staff.cleaner}x Cleaner — happier guests, reputation climbs`);
  return parts.length > 0 ? parts : ['No staff yet — hire help to serve faster.'];
}
