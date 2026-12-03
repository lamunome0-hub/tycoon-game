// Senja Market Tycoon — all drawing. One canvas, one logical 1280x720
// field scaled to the window. draw() paints the current screen and returns
// the clickable rects for that frame, so main.js can route clicks.
import {
  BUILDINGS, BUILDING_ORDER, DAYS, FIELD, FONT, PALETTE, SLOTS, STAFF,
  STAFF_ORDER, TOPBAR_H, WEATHER,
} from './config.js';
import { demandForPrice, earningsMult, priceCap, priceFloor, serveTime, seats } from './economy.js';
import { coinPos } from './customers.js';
import { staffSummary } from './staff.js';

const W = FIELD.width;
const H = FIELD.height;

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function money(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

function stars(n, max = 5) {
  let s = '';
  for (let i = 0; i < max; i += 1) s += i < n ? '★' : '☆';
  return s;
}

/** Dusk sky: deep indigo up top, amber at the horizon; darkens as the day
 * wears on (dayTime 0 = golden dusk, 45 = deep night). */
function drawSky(ctx, dayTime, weather) {
  const night = Math.min(1, (dayTime || 0) / 45);
  const top = night > 0.5 ? '#120e33' : PALETTE.skyTop;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.72, PALETTE.skyLow);
  g.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Stars fade in as night falls.
  ctx.fillStyle = '#ffffff';
  const starSeed = [42, 130, 260, 380, 520, 640, 790, 900, 1010, 1150, 1200, 70, 200, 470, 700, 860, 980, 1100];
  for (let i = 0; i < starSeed.length; i += 1) {
    const sx = starSeed[i];
    const sy = 20 + ((i * 53) % 150);
    ctx.globalAlpha = 0.25 + 0.55 * night * (0.5 + ((i * 37) % 50) / 100);
    ctx.beginPath();
    ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Moon.
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.arc(1150, 112, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(26,20,64,0.35)';
  ctx.beginPath();
  ctx.arc(1140, 104, 7, 0, Math.PI * 2);
  ctx.arc(1160, 120, 5, 0, Math.PI * 2);
  ctx.fill();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,255,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i += 1) {
      const rx = (i * 97) % W;
      const ry = (i * 61) % 500 + 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  }
}

/** The ground: the market plot, the street the customers walk on, lamps. */
function drawGround(ctx) {
  // Plot.
  ctx.fillStyle = PALETTE.plot;
  rr(ctx, 24, 76, W - 48, 470, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.plotEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cobble path between the rows.
  ctx.fillStyle = '#4a3a68';
  ctx.fillRect(40, 344, W - 80, 22);
  // Street.
  ctx.fillStyle = PALETTE.street;
  ctx.fillRect(0, 560, W, H - 560);
  ctx.fillStyle = '#3a2d52';
  ctx.fillRect(0, 560, W, 6);
  // Street lamps.
  for (const lx of [90, 420, 760, 1100]) {
    ctx.strokeStyle = '#1c1430';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx, 648);
    ctx.lineTo(lx, 566);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx, 560, 4, lx, 560, 42);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, 560, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd678';
    ctx.beginPath();
    ctx.arc(lx, 560, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A warm string of lights sagging between two points. */
function drawStringLights(ctx, x1, y1, x2, y2, t) {
  ctx.strokeStyle = 'rgba(40,26,60,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 26, x2, y2);
  ctx.stroke();
  for (let i = 1; i < 8; i += 1) {
    const u = i / 8;
    const bx = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
    const by = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * (Math.max(y1, y2) + 26) + u * u * y2;
    const tw = 0.7 + 0.3 * Math.sin(t * 3 + i * 1.7);
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,214,120,${tw})` : `rgba(255,150,110,${tw})`;
    ctx.beginPath();
    ctx.arc(bx, by + 5, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Mini vector icons for the stall types (drawn, never emoji, so they
 * render identically in every browser). */
function drawIcon(ctx, type, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.lineCap = 'round';
  if (type === 'food') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.45);
    ctx.lineTo(s * 0.5, -s * 0.45);
    ctx.stroke();
    for (const u of [-0.28, 0, 0.28]) {
      ctx.beginPath();
      ctx.arc(u * s, -u * s, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'drink') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, -s * 0.2);
    ctx.lineTo(s * 0.32, -s * 0.2);
    ctx.lineTo(s * 0.22, s * 0.42);
    ctx.lineTo(-s * 0.22, s * 0.42);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.1, -s * 0.2);
    ctx.lineTo(s * 0.3, -s * 0.5);
    ctx.stroke();
  } else if (type === 'game') {
    // A target: white outer ring, coloured middle, white centre dot.
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flower') {
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'stage') {
    ctx.font = `700 ${s}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♪', 0, s * 0.06);
  }
  ctx.restore();
}

/** One stall, pseudo-3D: shadow, striped awning, sign, counter, glow and
 * smoke while serving, level stars, price tag. */
function drawStall(ctx, stall, slot, index, stalls, t, boosted) {
  const def = BUILDINGS[stall.type];
  const { x, y, w, h } = slot;
  const cx = x + w / 2;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, y + h - 6, w * 0.42, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Warm glow while serving.
  if (stall.glow > 0.05) {
    const glow = ctx.createRadialGradient(cx, y + h * 0.55, 10, cx, y + h * 0.55, 150);
    glow.addColorStop(0, `rgba(255,190,90,${0.35 * stall.glow})`);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 20, y - 30, w + 40, h + 50);
  }
  if (stall.type === 'stage') {
    drawStage(ctx, stall, slot, t);
  } else {
    // Poles.
    ctx.strokeStyle = '#241a33';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 34, y + 52);
    ctx.lineTo(x + 34, y + h - 12);
    ctx.moveTo(x + w - 34, y + 52);
    ctx.lineTo(x + w - 34, y + h - 12);
    ctx.stroke();
    // Body.
    const body = ctx.createLinearGradient(x + 30, y + 60, x + 30, y + h - 12);
    body.addColorStop(0, def.light);
    body.addColorStop(0.35, def.color);
    body.addColorStop(1, def.dark);
    ctx.fillStyle = body;
    rr(ctx, x + 30, y + 58, w - 60, h - 70, 10);
    ctx.fill();
    // Counter.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 30, y + h - 44, w - 60, 12);
    ctx.fillStyle = '#f5efe2';
    rr(ctx, x + 24, y + h - 34, w - 48, 22, 8);
    ctx.fill();
    // Awning: striped trapezoid with a scalloped edge.
    const awY = y + 18;
    const awH = 34;
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? def.color : '#f5efe2';
      const sx = x + 22 + (i * (w - 44)) / 8;
      ctx.beginPath();
      ctx.moveTo(sx, awY);
      ctx.lineTo(sx + (w - 44) / 8, awY);
      ctx.lineTo(sx + (w - 44) / 8 - 4, awY + awH);
      ctx.lineTo(sx - 4, awY + awH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = def.dark;
    for (let i = 0; i < 8; i += 1) {
      const sx = x + 22 + (i * (w - 44)) / 8 + (w - 44) / 16;
      ctx.beginPath();
      ctx.arc(sx, awY + awH, (w - 44) / 16, 0, Math.PI);
      ctx.fill();
    }
    // Sign.
    ctx.fillStyle = '#241a33';
    rr(ctx, cx - 62, y + 2, 124, 22, 8);
    ctx.fill();
    text(ctx, def.short, cx, y + 18, 13, '#f5efe2', 'center', 800);
    // Icon on the body.
    drawIcon(ctx, stall.type, cx, y + 92, 44, 'rgba(255,255,255,0.92)');
    // Smoke puffs while serving food or drinks.
    if (stall.smoke > 0.05 && (stall.type === 'food' || stall.type === 'drink')) {
      for (let i = 0; i < 3; i += 1) {
        const ph = (t * 0.5 + i / 3) % 1;
        ctx.fillStyle = `rgba(230,225,235,${0.35 * stall.smoke * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(cx - 30 + i * 30 + Math.sin(t * 2 + i) * 4, y + 46 - ph * 34, 5 + ph * 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Level stars.
  text(ctx, stars(stall.level, 3), cx, y - 6, 15, PALETTE.gold, 'center', 800);
  // Price tag.
  ctx.fillStyle = '#241a33';
  rr(ctx, cx - 34, y + h - 30, 68, 24, 10);
  ctx.fill();
  text(ctx, stall.type === 'stage' ? 'BOOST' : money(stall.price), cx, y + h - 13, 14, PALETTE.gold, 'center', 800);
  // Stage boost badge.
  if (boosted && stall.type !== 'stage') {
    ctx.fillStyle = '#4fc3f7';
    rr(ctx, x + w - 52, y + 30, 46, 20, 9);
    ctx.fill();
    text(ctx, 'x1.35', x + w - 29, y + 45, 11, '#0e2438', 'center', 800);
  }
}

function drawStage(ctx, stall, slot, t) {
  const { x, y, w, h } = slot;
  const cx = x + w / 2;
  // Spotlights.
  for (const s of [-1, 1]) {
    const beam = ctx.createLinearGradient(cx + s * 70, y + 10, cx + s * 130, y + h);
    beam.addColorStop(0, 'rgba(140,220,255,0.35)');
    beam.addColorStop(1, 'rgba(140,220,255,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx + s * 70 - 8, y + 8);
    ctx.lineTo(cx + s * 70 + 8, y + 8);
    ctx.lineTo(cx + s * 130 + 26, y + h);
    ctx.lineTo(cx + s * 130 - 26, y + h);
    ctx.closePath();
    ctx.fill();
  }
  // Platform.
  const body = ctx.createLinearGradient(x + 30, y + 70, x + 30, y + h - 12);
  body.addColorStop(0, '#8fd8ff');
  body.addColorStop(0.5, '#4fc3f7');
  body.addColorStop(1, '#2b7fb0');
  ctx.fillStyle = body;
  rr(ctx, x + 30, y + 70, w - 60, h - 82, 10);
  ctx.fill();
  // Speaker stacks.
  ctx.fillStyle = '#241a33';
  rr(ctx, x + 34, y + 78, 26, 54, 6);
  ctx.fill();
  rr(ctx, x + w - 60, y + 78, 26, 54, 6);
  ctx.fill();
  ctx.fillStyle = '#8fd8ff';
  for (const sx of [x + 47, x + w - 47]) {
    ctx.beginPath();
    ctx.arc(sx, y + 94, 7, 0, Math.PI * 2);
    ctx.arc(sx, y + 116, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bouncing notes.
  const notes = ['♪', '♫', '♪'];
  ctx.fillStyle = '#f5efe2';
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i += 1) {
    const ny = y + 96 - Math.abs(Math.sin(t * 2.4 + i * 1.4)) * 14;
    ctx.fillText(notes[i], cx - 34 + i * 34, ny);
  }
  // Sign.
  ctx.fillStyle = '#241a33';
  rr(ctx, cx - 62, y + 2, 124, 22, 8);
  ctx.fill();
  text(ctx, 'STAGE', cx, y + 18, 13, '#f5efe2', 'center', 800);
}

/** An empty buildable slot: dashed outline, a big +, and a hint. */
function drawEmptySlot(ctx, slot, index, selected) {
  const { x, y, w, h } = slot;
  ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.slotEdge;
  ctx.lineWidth = selected ? 3 : 2;
  ctx.setLineDash([10, 8]);
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = selected ? 'rgba(242,201,76,0.12)' : 'rgba(255,255,255,0.03)';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  text(ctx, '+', x + w / 2, y + h / 2 + 6, 44, selected ? PALETTE.gold : '#8b7fb0', 'center', 300);
  text(ctx, `BUILD  ·  slot ${index + 1}`, x + w / 2, y + h - 16, 13, selected ? PALETTE.gold : PALETTE.muted, 'center', 700);
}

/** One customer: a little person with a bobbing walk, shirt, hair and a
 * mood face; a thought bubble shows what they want while they queue. */
function drawCustomer(ctx, c, t) {
  const bob = c.state === 'walk' || c.state === 'leave' ? Math.abs(Math.sin(c.bob)) * 4 : 0;
  const x = c.x;
  const y = c.y - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 16, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = c.shirt;
  rr(ctx, x - 9, y - 6, 18, 20, 7);
  ctx.fill();
  // Head.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y - 14, 9, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = '#2b1d33';
  ctx.beginPath();
  ctx.arc(x, y - 17, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  // Face: happy ^ ^, angry > <, waiting - -.
  ctx.strokeStyle = '#2b1d33';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (c.mood === 'happy') {
    ctx.arc(x - 4, y - 15, 2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.moveTo(x + 2, y - 13);
    ctx.arc(x + 4, y - 15, 2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.moveTo(x - 3, y - 9);
    ctx.arc(x, y - 11, 3, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (c.mood === 'angry') {
    ctx.moveTo(x - 6, y - 18);
    ctx.lineTo(x - 2, y - 15);
    ctx.moveTo(x + 6, y - 18);
    ctx.lineTo(x + 2, y - 15);
    ctx.moveTo(x - 3, y - 8);
    ctx.lineTo(x + 3, y - 8);
  } else {
    ctx.moveTo(x - 6, y - 15);
    ctx.lineTo(x - 2, y - 15);
    ctx.moveTo(x + 2, y - 15);
    ctx.lineTo(x + 6, y - 15);
  }
  ctx.stroke();
  // Thought bubble while queuing or being served.
  if (c.state === 'queue' || c.state === 'served') {
    const stall = c._stallDef;
    ctx.fillStyle = 'rgba(245,239,226,0.95)';
    ctx.beginPath();
    ctx.arc(x + 18, y - 38, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 30);
    ctx.lineTo(x + 16, y - 24);
    ctx.lineTo(x + 6, y - 28);
    ctx.closePath();
    ctx.fill();
    if (stall) drawIcon(ctx, stall.type, x + 18, y - 38, 13, stall.color);
  }
  // Patience ring while queuing.
  if (c.state === 'queue') {
    const frac = Math.max(0, 1 - c.wait / c.patience);
    ctx.strokeStyle = frac > 0.4 ? '#7ddb8a' : '#ff7a6b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y + 20, 7, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

/** The top strip: cash, day, today's profit, reputation, weather, and the
 * Staff / Guests / speed / pause / mute buttons. */
function drawTopBar(ctx, s, ui, R) {
  ctx.fillStyle = PALETTE.topbar;
  ctx.fillRect(0, 0, W, TOPBAR_H);
  ctx.fillStyle = PALETTE.topbarEdge;
  ctx.fillRect(0, TOPBAR_H - 3, W, 3);
  // Cash.
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.arc(34, 32, 13, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '$', 34, 37, 16, '#241a33', 'center', 800);
  text(ctx, money(s.cash), 56, 40, 26, '#f5efe2', 'left', 800);
  text(ctx, 'CASH', 56, 20, 11, PALETTE.muted, 'left', 700);
  // Day.
  text(ctx, `DAY ${s.day} / ${DAYS}`, 250, 40, 22, '#f5efe2', 'left', 800);
  text(ctx, WEATHER[s.weather].label, 250, 20, 11, PALETTE.muted, 'left', 700);
  // Today's revenue.
  text(ctx, money(s.dayRevenue), 430, 40, 22, PALETTE.green, 'left', 800);
  text(ctx, "TODAY'S SALES", 430, 20, 11, PALETTE.muted, 'left', 700);
  // Reputation stars.
  const repStars = Math.round((s.reputation / 100) * 5);
  text(ctx, stars(repStars), 590, 40, 20, PALETTE.gold, 'left', 800);
  text(ctx, `REPUTATION ${Math.round(s.reputation)}`, 590, 20, 11, PALETTE.muted, 'left', 700);
  // Event banner, if any.
  if (s.dayEventText) {
    text(ctx, '⚠ ' + s.dayEventText, 700, 40, 12, '#ffb46b', 'left', 700);
  }
  // Buttons.
  const btns = [
    { key: 'staff', label: 'Staff', x: 896, w: 62 },
    { key: 'guests', label: 'Guests', x: 964, w: 62 },
    { key: 'speed', label: `${s.speed}x`, x: 1032, w: 46 },
    { key: 'pause', label: s.paused ? '▶' : '❚❚', x: 1084, w: 46 },
    { key: 'mute', label: s.muted ? '✕' : '♪', x: 1136, w: 46 },
  ];
  for (const b of btns) {
    const active = (b.key === 'staff' && ui.panel === 'staff')
      || (b.key === 'guests' && ui.panel === 'guests');
    ctx.fillStyle = active ? PALETTE.gold : '#3a2d52';
    rr(ctx, b.x, 14, b.w, 36, 9);
    ctx.fill();
    ctx.strokeStyle = active ? '#8a6d1f' : PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, 38, b.key === 'speed' ? 15 : 14, active ? '#241a33' : '#f5efe2', 'center', 800);
    R[b.key] = { x: b.x, y: 14, w: b.w, h: 36 };
  }
}

function panelShell(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,6,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, x + 24, y + 36, 22, '#f5efe2', 'left', 800);
  // Close button.
  ctx.fillStyle = '#3a2d52';
  rr(ctx, x + w - 52, y + 12, 36, 30, 8);
  ctx.fill();
  text(ctx, '✕', x + w - 34, y + 34, 15, '#f5efe2', 'center', 800);
  return { x: x + w - 52, y: y + 12, w: 36, h: 30 };
}

/** Build menu: five building cards with costs. Keys 1-5 pick a type. */
function drawBuildMenu(ctx, s, ui, R) {
  const x = 190, y = 120, w = 900, h = 420;
  const close = panelShell(ctx, x, y, w, h, `Build on slot ${ui.panelSlot + 1}  —  cash ${money(s.cash)}`);
  R.close = close;
  text(ctx, 'Pick a building — click a card, or press 1–5 then click a slot.', x + 24, y + 64, 15, PALETTE.muted, 'left', 600);
  const cw = 158, ch = 290, gap = 14;
  for (let i = 0; i < BUILDING_ORDER.length; i += 1) {
    const key = BUILDING_ORDER[i];
    const def = BUILDINGS[key];
    const cx = x + 24 + i * (cw + gap);
    const cy = y + 84;
    const afford = s.cash >= def.cost;
    const sel = ui.selectedBuilding === key;
    ctx.fillStyle = sel ? '#4a3a68' : '#33264f';
    rr(ctx, cx, cy, cw, ch, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? PALETTE.gold : (afford ? PALETTE.panelEdge : '#5a4a72');
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.stroke();
    drawIcon(ctx, key, cx + cw / 2, cy + 56, 52, def.light);
    text(ctx, def.name, cx + cw / 2, cy + 108, 16, '#f5efe2', 'center', 800);
    text(ctx, money(def.cost), cx + cw / 2, cy + 138, 24, afford ? PALETTE.gold : PALETTE.red, 'center', 800);
    text(ctx, def.price > 0 ? `sells at ${money(def.price)}` : 'no sales — boosts others', cx + cw / 2, cy + 164, 12, PALETTE.muted, 'center', 600);
    const words = def.desc.split(' ');
    let line = '';
    let ly = cy + 190;
    for (const word of words) {
      if (ctx.measureText(line + word).width > cw - 20) {
        text(ctx, line.trim(), cx + cw / 2, ly, 12, '#cfc6e4', 'center', 600);
        ly += 17;
        line = '';
      }
      line += word + ' ';
    }
    text(ctx, line.trim(), cx + cw / 2, ly, 12, '#cfc6e4', 'center', 600);
    text(ctx, `[${i + 1}]`, cx + cw / 2, cy + ch - 16, 13, PALETTE.muted, 'center', 700);
    R[`build_${key}`] = { x: cx, y: cy, w: cw, h: ch };
  }
}

/** Stall panel: price, demand, upgrade, demolish. */
function drawStallPanel(ctx, s, ui, R) {
  const stall = s.stalls[ui.panelSlot];
  if (!stall) return;
  const def = BUILDINGS[stall.type];
  const x = 330, y = 130, w = 620, h = 400;
  const close = panelShell(ctx, x, y, w, h, `${def.name} — slot ${ui.panelSlot + 1} · Level ${stall.level}`);
  R.close = close;
  drawIcon(ctx, stall.type, x + 60, y + 96, 64, def.light);
  text(ctx, `Earned total ${money(stall.earned)} · served ${stall.served} guests`, x + 110, y + 84, 15, '#cfc6e4', 'left', 600);
  text(ctx, `Service ${serveTime(stall.type, stall.level, s.staff.cook).toFixed(1)}s per guest · ${seats(stall.type, stall.level, s.staff.server)} at once`, x + 110, y + 108, 15, '#cfc6e4', 'left', 600);
  // Price controls.
  text(ctx, 'PRICE PER SALE', x + 24, y + 170, 13, PALETTE.muted, 'left', 700);
  ctx.fillStyle = '#3a2d52';
  rr(ctx, x + 24, y + 180, 44, 44, 9);
  ctx.fill();
  text(ctx, '−', x + 46, y + 211, 24, '#f5efe2', 'center', 800);
  R.priceDown = { x: x + 24, y: y + 180, w: 44, h: 44 };
  text(ctx, money(stall.price), x + 130, y + 213, 30, PALETTE.gold, 'center', 800);
  ctx.fillStyle = '#3a2d52';
  rr(ctx, x + 192, y + 180, 44, 44, 9);
  ctx.fill();
  text(ctx, '+', x + 214, y + 211, 24, '#f5efe2', 'center', 800);
  R.priceUp = { x: x + 192, y: y + 180, w: 44, h: 44 };
  text(ctx, `cap ${money(priceCap(stall.type, stall.level))} · floor ${money(priceFloor(stall.type))}`, x + 260, y + 208, 14, PALETTE.muted, 'left', 600);
  // Demand bar.
  const demand = demandForPrice(stall.price, def.price);
  text(ctx, `DEMAND  ${Math.round(demand * 100)}%`, x + 24, y + 252, 13, PALETTE.muted, 'left', 700);
  ctx.fillStyle = '#241a33';
  rr(ctx, x + 24, y + 260, 300, 14, 7);
  ctx.fill();
  ctx.fillStyle = demand > 1 ? PALETTE.green : demand > 0.8 ? PALETTE.gold : PALETTE.red;
  rr(ctx, x + 24, y + 260, Math.min(300, 300 * (demand / 1.8)), 14, 7);
  ctx.fill();
  text(ctx, demand > 1 ? 'Cheap price pulls a crowd' : demand > 0.8 ? 'Fair price, steady crowd' : 'Too pricey — guests walk past', x + 340, y + 272, 13, '#cfc6e4', 'left', 600);
  // Upgrade + demolish.
  if (stall.level < 3) {
    const cost = stall.level === 1 ? 150 : 300;
    const afford = s.cash >= cost;
    ctx.fillStyle = afford ? PALETTE.gold : '#5a4a72';
    rr(ctx, x + 24, y + 300, 280, 48, 10);
    ctx.fill();
    text(ctx, `Upgrade to Lv ${stall.level + 1} — ${money(cost)}`, x + 164, y + 330, 16, afford ? '#241a33' : '#cfc6e4', 'center', 800);
    R.upgrade = { x: x + 24, y: y + 300, w: 280, h: 48 };
  } else {
    text(ctx, 'Max level — this stall is a local legend.', x + 24, y + 330, 15, PALETTE.gold, 'left', 700);
  }
  ctx.fillStyle = '#5a2d33';
  rr(ctx, x + 340, y + 300, 200, 48, 10);
  ctx.fill();
  text(ctx, 'Demolish (+50% back)', x + 440, y + 330, 15, '#ffb0a5', 'center', 700);
  R.demolish = { x: x + 340, y: y + 300, w: 200, h: 48 };
  text(ctx, 'Esc closes · click the stall again to reopen', x + 24, y + h - 18, 13, PALETTE.muted, 'left', 600);
}

/** Staff panel: hire cooks, servers and cleaners. */
function drawStaffPanel(ctx, s, ui, R) {
  const x = 330, y = 130, w = 620, h = 400;
  const close = panelShell(ctx, x, y, w, h, `Staff — nightly wages ${money(s.staff.cook * 25 + s.staff.server * 20 + s.staff.cleaner * 15)}`);
  R.close = close;
  let cy = y + 70;
  for (const key of STAFF_ORDER) {
    const def = STAFF[key];
    const count = s.staff[key];
    const afford = s.cash >= def.hire;
    ctx.fillStyle = '#33264f';
    rr(ctx, x + 24, cy, w - 48, 84, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, def.name, x + 44, cy + 32, 19, '#f5efe2', 'left', 800);
    text(ctx, def.desc, x + 44, cy + 58, 14, '#cfc6e4', 'left', 600);
    text(ctx, `Hired: ${count}`, x + 44, cy + 76, 13, PALETTE.muted, 'left', 700);
    ctx.fillStyle = afford ? PALETTE.gold : '#5a4a72';
    rr(ctx, x + w - 170, cy + 20, 140, 44, 10);
    ctx.fill();
    text(ctx, `Hire ${money(def.hire)}`, x + w - 100, cy + 48, 15, afford ? '#241a33' : '#cfc6e4', 'center', 800);
    R[`hire_${key}`] = { x: x + w - 170, y: cy + 20, w: 140, h: 44 };
    cy += 100;
  }
  const lines = staffSummary(s);
  text(ctx, lines.join('  ·  '), x + 24, y + h - 20, 13, PALETTE.muted, 'left', 600);
}

/** Guests panel: the recent-visitors log. */
function drawGuestsPanel(ctx, s, ui, R) {
  const x = 700, y = 80, w = 540, h = 560;
  const close = panelShell(ctx, x, y, w, h, 'Recent guests');
  R.close = close;
  text(ctx, `${s.totalVisitors} visitors · ${s.happyCount} happy · ${s.angryCount} left angry`, x + 24, y + 64, 14, PALETTE.muted, 'left', 600);
  let cy = y + 92;
  if (s.guestLog.length === 0) {
    text(ctx, 'No guests yet — build a stall and they will come.', x + 24, cy + 20, 15, '#cfc6e4', 'left', 600);
  }
  for (const visit of s.guestLog.slice(0, 7)) {
    ctx.fillStyle = visit.mood === 'angry' ? 'rgba(255,122,107,0.12)' : 'rgba(125,219,138,0.10)';
    rr(ctx, x + 24, cy, w - 48, 46, 10);
    ctx.fill();
    const face = visit.mood === 'happy' ? '☺' : visit.mood === 'angry' ? '☹' : '•';
    text(ctx, face, x + 44, cy + 31, 18, visit.mood === 'angry' ? PALETTE.red : PALETTE.green, 'center', 800);
    text(ctx, `${visit.name} — ${visit.text}`, x + 64, cy + 30, 14, '#f5efe2', 'left', 600);
    cy += 56;
  }
  text(ctx, 'Happy guests raise your reputation —', x + 24, y + h - 44, 13, PALETTE.muted, 'left', 600);
  text(ctx, 'and a good reputation brings more guests tomorrow.', x + 24, y + h - 24, 13, PALETTE.muted, 'left', 600);
}

/** The title screen: the market at dusk behind the title, Play + How to. */
function drawTitle(ctx, s, ui, R) {
  drawSky(ctx, 8, 'clear');
  // A little demo market along the bottom, for atmosphere.
  const demo = [
    { type: 'food', x: 90 }, { type: 'drink', x: 330 }, { type: 'game', x: 570 },
    { type: 'flower', x: 810 }, { type: 'stage', x: 1030 },
  ];
  ctx.fillStyle = PALETTE.plot;
  ctx.fillRect(0, 512, W, 208);
  for (const d of demo) {
    const fake = { type: d.type, level: 1, price: 8, earned: 0, served: 0, serving: true, smoke: 0.8, glow: 0.6 };
    drawStall(ctx, fake, { x: d.x - 20, y: 520, w: 200, h: 150 }, 0, [], s.time, false);
  }
  drawStringLights(ctx, 120, 512, 640, 504, s.time);
  drawStringLights(ctx, 640, 504, 1160, 512, s.time);
  // Title block.
  ctx.fillStyle = 'rgba(16,10,36,0.55)';
  rr(ctx, 240, 72, 800, 292, 24);
  ctx.fill();
  text(ctx, 'SENJA MARKET', 640, 168, 72, '#f5efe2', 'center', 900);
  text(ctx, 'T Y C O O N', 640, 226, 40, PALETTE.gold, 'center', 800);
  text(ctx, 'Build stalls, serve the night crowd, and grow a tiny plot', 640, 272, 19, '#d8cfe8', 'center', 600);
  text(ctx, 'into the best night market in town — 30 days to prove it.', 640, 300, 19, '#d8cfe8', 'center', 600);
  if (ui.best > 0) {
    text(ctx, `Best net worth so far: ${money(ui.best)}`, 640, 340, 16, PALETTE.gold, 'center', 700);
  }
  // Buttons.
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, 490, 384, 300, 58, 14);
  ctx.fill();
  text(ctx, '▶  PLAY', 640, 421, 24, '#241a33', 'center', 800);
  R.play = { x: 490, y: 384, w: 300, h: 58 };
  ctx.fillStyle = '#3a2d52';
  rr(ctx, 490, 454, 300, 48, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 484, 17, '#f5efe2', 'center', 800);
  R.howto = { x: 490, y: 454, w: 300, h: 48 };
  text(ctx, 'Mouse + keyboard  ·  1–5 build  ·  Space speed  ·  Esc close  ·  M mute', 640, 706, 14, PALETTE.muted, 'center', 600);
}

/** How-to overlay on the title screen. */
function drawHowTo(ctx, ui, R) {
  const x = 330, y = 110, w = 620, h = 480;
  const close = panelShell(ctx, x, y, w, h, 'How to play');
  R.close = close;
  const lines = [
    ['1.', 'Click an empty plot slot, pick a building, and pay to build it.'],
    ['2.', 'Guests walk in from the street, queue, buy, and pay coins.'],
    ['3.', 'Click a stall to change its price, upgrade it, or demolish it.'],
    ['4.', 'Cheap prices pull a crowd; dear prices earn more per sale.'],
    ['5.', 'Hire staff: cooks serve faster, servers serve more at once,'],
    ['', 'cleaners keep your reputation shining.'],
    ['6.', 'Rain halves the crowd, festivals double it, weekends boom.'],
    ['7.', 'Each night you pay upkeep and wages — then the ledger shows'],
    ['', 'whether the day made money. Survive 30 days with the'],
    ['', 'highest net worth to become a Legend of the Night Market.'],
  ];
  let ly = y + 80;
  for (const [num, line] of lines) {
    text(ctx, num, x + 24, ly, 16, PALETTE.gold, 'left', 800);
    text(ctx, line, x + 56, ly, 16, '#e8e0f2', 'left', 600);
    ly += 34;
  }
  text(ctx, 'Keys: 1–5 pick a building · Space pause / speed · Esc close · M mute', x + 24, y + h - 24, 13, PALETTE.muted, 'left', 600);
}

/** End-of-day ledger: revenue, upkeep, wages, event, net. */
function drawLedger(ctx, s, ui, R) {
  const last = s.ledger[s.ledger.length - 1];
  const x = 380, y = 110, w = 520, h = 460;
  ctx.fillStyle = 'rgba(10,6,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `Day ${last.day} — closing the books`, x + 28, y + 42, 22, '#f5efe2', 'left', 800);
  text(ctx, WEATHER[last.weather].label, x + 28, y + 66, 14, PALETTE.muted, 'left', 600);
  const rows = [
    ['Sales tonight', money(last.revenue), PALETTE.green],
    ['Stall upkeep', '−' + money(last.upkeep), PALETTE.red],
    ['Staff wages', '−' + money(last.wages), PALETTE.red],
    ['Events', (last.eventNet >= 0 ? '+' : '') + money(last.eventNet), last.eventNet >= 0 ? PALETTE.green : PALETTE.red],
  ];
  let ry = y + 116;
  for (const [label, value, color] of rows) {
    text(ctx, label, x + 28, ry, 18, '#e8e0f2', 'left', 600);
    text(ctx, value, x + w - 28, ry, 18, color, 'right', 800);
    ctx.strokeStyle = '#3a2d52';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 28, ry + 12);
    ctx.lineTo(x + w - 28, ry + 12);
    ctx.stroke();
    ry += 48;
  }
  if (last.eventNote) {
    text(ctx, last.eventNote, x + 28, ry + 6, 14, '#ffb46b', 'left', 600);
    ry += 30;
  }
  text(ctx, 'NET TONIGHT', x + 28, ry + 34, 15, PALETTE.muted, 'left', 700);
  text(ctx, (last.net >= 0 ? '+' : '') + money(last.net), x + w - 28, ry + 38, 30, last.net >= 0 ? PALETTE.green : PALETTE.red, 'right', 800);
  text(ctx, `Cash now ${money(s.cash)} · Reputation ${Math.round(s.reputation)}`, x + 28, ry + 72, 14, PALETTE.muted, 'left', 600);
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, x + 110, y + h - 76, 300, 52, 12);
  ctx.fill();
  text(ctx, `Start Day ${s.day}  →`, x + 260, y + h - 42, 19, '#241a33', 'center', 800);
  R.nextDay = { x: x + 110, y: y + h - 76, w: 300, h: 52 };
}

/** The Day-30 final report: net worth, rank, totals. */
function drawFinal(ctx, s, ui, R) {
  const rank = s.finalRank || { title: 'Street Vendor', stars: 1 };
  const x = 330, y = 80, w = 620, h = 540;
  ctx.fillStyle = 'rgba(10,6,24,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'DAY 30 — THE MARKET CLOSES', x + w / 2, y + 46, 15, PALETTE.muted, 'center', 700);
  text(ctx, stars(rank.stars), x + w / 2, y + 92, 34, PALETTE.gold, 'center', 800);
  text(ctx, rank.title, x + w / 2, y + 136, 30, PALETTE.gold, 'center', 800);
  const rows = [
    ['Final net worth', money(s.finalNetWorth)],
    ['Cash in hand', money(s.cash)],
    ['Total sales, 30 days', money(s.totalRevenue)],
    ['Guests served', String(s.totalVisitors)],
    ['Happy guests', String(s.happyCount)],
    ['Guests who left angry', String(s.angryCount)],
    ['Staff hired', String(s.staffHired)],
  ];
  let ry = y + 186;
  for (const [label, value] of rows) {
    text(ctx, label, x + 40, ry, 17, '#e8e0f2', 'left', 600);
    text(ctx, value, x + w - 40, ry, 17, '#f5efe2', 'right', 800);
    ry += 36;
  }
  if (s.finalNetWorth > ui.best) {
    text(ctx, '★ New best net worth! ★', x + w / 2, y + h - 96, 17, PALETTE.gold, 'center', 800);
  }
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, x + 160, y + h - 72, 300, 52, 12);
  ctx.fill();
  text(ctx, '↻  PLAY AGAIN', x + 310, y + h - 38, 19, '#241a33', 'center', 800);
  R.playAgain = { x: x + 160, y: y + h - 72, w: 300, h: 52 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  function draw(s, ui) {
    const R = {};
    const t = s.time || 0;
    if (ui.screen === 'title') {
      drawTitle(ctx, s, ui, R);
      if (ui.panel === 'howto') drawHowTo(ctx, ui, R);
      return R;
    }
    // Gameplay backdrop (also under the ledger / final overlays).
    drawSky(ctx, s.dayTime, s.weather);
    drawGround(ctx);
    drawStringLights(ctx, 60, 90, 640, 82, t);
    drawStringLights(ctx, 640, 82, 1220, 90, t);
    // Slots and stalls.
    for (let i = 0; i < SLOTS.length; i += 1) {
      const stall = s.stalls[i];
      if (!stall) {
        drawEmptySlot(ctx, SLOTS[i], i, ui.selectedSlot === i);
        R[`slot_${i}`] = SLOTS[i];
      } else {
        const boosted = earningsMult(i, s.stalls, SLOTS) > 1;
        drawStall(ctx, stall, SLOTS[i], i, s.stalls, t, boosted);
        R[`slot_${i}`] = SLOTS[i];
      }
    }
    // Customers (with their stall's definition attached for the bubble).
    for (const c of s.customers) {
      const stall = s.stalls[c.stall];
      c._stallDef = stall;
      drawCustomer(ctx, c, t);
    }
    // Coins flying to the till.
    for (const coin of s.coins) {
      const p = coinPos(coin);
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6d1f';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, '$', p.x, p.y + 4, 11, '#8a6d1f', 'center', 800);
    }
    // Power cut: dim the stalls.
    if (s.dayTime < s.powerOutUntil && s.dayTime > 0) {
      ctx.fillStyle = 'rgba(8,4,20,0.45)';
      ctx.fillRect(0, TOPBAR_H, W, 484);
      text(ctx, '⚡ POWER CUT — stalls dark until the lights return', 640, 120, 20, '#ffb46b', 'center', 800);
    }
    drawTopBar(ctx, s, ui, R);
    // Panels.
    if (ui.panel === 'build') drawBuildMenu(ctx, s, ui, R);
    else if (ui.panel === 'stall') drawStallPanel(ctx, s, ui, R);
    else if (ui.panel === 'staff') drawStaffPanel(ctx, s, ui, R);
    else if (ui.panel === 'guests') drawGuestsPanel(ctx, s, ui, R);
    // Screens on top.
    if (ui.screen === 'ledger') drawLedger(ctx, s, ui, R);
    else if (ui.screen === 'final') drawFinal(ctx, s, ui, R);
    else if (ui.screen === 'paused') {
      ctx.fillStyle = 'rgba(10,6,24,0.6)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, 'PAUSED', 640, 340, 56, '#f5efe2', 'center', 900);
      text(ctx, 'Press Space or click to continue', 640, 386, 18, PALETTE.muted, 'center', 600);
    }
    return R;
  }

  return { draw };
}
