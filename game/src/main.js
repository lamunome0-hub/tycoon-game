// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between title, play, ledger
// (end of day), final (Day 30), and paused, with build / stall / staff /
// guests panels on top of play.
//
// ?shot=title|play|customers|profit (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. ?selftest=1 runs the headless self-test and prints it.
import { BEST_KEY, BUILDINGS, BUILDING_ORDER, DAYS, SCREEN_FINAL, SCREEN_LEDGER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, EV_BUILT, EV_DAY_END, EV_GAME_END, EV_HIRED, EV_UPGRADED } from './world.js';
import { EV_CUSTOMER_BOUGHT } from './customers.js';
import { rankFor } from './config.js';
import {
  ACTION_CONFIRM, ACTION_ESCAPE, ACTION_MUTE, ACTION_PAUSE, createInput, hitRect,
} from './input.js';
import { createRenderer } from './render.js';
import { createAudio, playBuild, playChime, playCoin, playError, playPop, setMuted } from './audio.js';
import { selfTest, stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const game = stageShot(name, seed);
  const renderer = createRenderer(canvas);
  const ui = {
    screen: game.state.screen,
    panel: game.state.panel,
    panelSlot: game.state.panelSlot,
    selectedSlot: game.state.selectedSlot,
    selectedBuilding: game.state.selectedBuilding,
    best: game.state.best,
  };
  let painted = 0;
  function paint() {
    renderer.draw(game.state, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (params.get('selftest') === '1') {
  const failures = selfTest();
  const pre = document.createElement('pre');
  pre.textContent = failures.length === 0
    ? 'SELFTEST PASS'
    : `SELFTEST FAIL:\n${failures.join('\n')}`;
  document.body.appendChild(pre);
  window.__selftest = failures;
} else if (shot) {
  runShot(shot);
} else {
  runGame();
}

function runGame() {
  const game = createGame(seed);
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const audio = createAudio();
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let rects = {};

  const ui = {
    screen: SCREEN_TITLE,
    panel: null,
    panelSlot: -1,
    selectedSlot: -1,
    selectedBuilding: 'food',
    best,
  };

  function announce(message) {
    status.textContent = message;
  }

  function syncUi() {
    ui.screen = game.state.screen;
    ui.panel = game.state.panel;
    ui.panelSlot = game.state.panelSlot;
    ui.selectedSlot = game.state.selectedSlot;
    ui.selectedBuilding = game.state.selectedBuilding;
    ui.best = best;
  }

  function startGame() {
    game.startGame();
    game.state.screen = SCREEN_PLAY;
    syncUi();
    announce('Day 1. Click an empty slot to build your first stall.');
  }

  function endGame() {
    game.state.finalRank = rankFor(game.state.finalNetWorth);
    if (game.state.finalNetWorth > best) {
      best = game.state.finalNetWorth;
      saveBest(best);
    }
    syncUi();
    announce(`Day 30 done. Net worth ${game.state.finalNetWorth}. ${game.state.finalRank.title}.`);
  }

  function closePanel() {
    game.state.panel = null;
    game.state.panelSlot = -1;
    game.state.selectedSlot = -1;
    syncUi();
  }

  function toggleSpeed() {
    game.state.speed = game.state.speed === 1 ? 2 : game.state.speed === 2 ? 3 : 1;
    announce(`Speed ${game.state.speed}x.`);
  }

  function togglePause() {
    if (game.state.screen !== SCREEN_PLAY && game.state.screen !== SCREEN_PAUSED) return;
    if (game.state.screen === SCREEN_PLAY) {
      game.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else {
      game.state.screen = SCREEN_PLAY;
      announce('Playing.');
    }
    syncUi();
  }

  function toggleMute() {
    game.state.muted = !game.state.muted;
    setMuted(audio, game.state.muted);
    announce(game.state.muted ? 'Muted.' : 'Sound on.');
  }

  /** Route one click (logical coordinates) for the current screen. */
  function handleClick(x, y) {
    const s = game.state;
    if (ui.screen === SCREEN_TITLE) {
      if (hitRect(rects.play, x, y)) { playPop(audio); startGame(); return; }
      if (hitRect(rects.howto, x, y)) { playPop(audio); s.panel = 'howto'; syncUi(); return; }
      if (hitRect(rects.close, x, y)) { closePanel(); return; }
      return;
    }
    if (ui.screen === SCREEN_LEDGER) {
      if (hitRect(rects.nextDay, x, y)) {
        playChime(audio);
        s.screen = SCREEN_PLAY;
        syncUi();
        announce(`Day ${s.day}. ${s.dayEventText || 'A fresh evening.'}`);
      }
      return;
    }
    if (ui.screen === SCREEN_FINAL) {
      if (hitRect(rects.playAgain, x, y)) { playPop(audio); startGame(); }
      return;
    }
    if (ui.screen === SCREEN_PAUSED) {
      togglePause();
      return;
    }
    // SCREEN_PLAY: panels first.
    if (ui.panel === 'build') {
      for (const key of BUILDING_ORDER) {
        if (hitRect(rects[`build_${key}`], x, y)) {
          if (game.buildStall(ui.panelSlot, key)) {
            playBuild(audio);
            announce(`${BUILDINGS[key].name} built on slot ${ui.panelSlot + 1}.`);
          } else {
            playError(audio);
            announce('Not enough cash for that building.');
          }
          closePanel();
          return;
        }
      }
      if (hitRect(rects.close, x, y)) { closePanel(); return; }
      return;
    }
    if (ui.panel === 'stall') {
      if (hitRect(rects.close, x, y)) { closePanel(); return; }
      if (hitRect(rects.priceDown, x, y)) { if (game.setPrice(ui.panelSlot, -1)) playPop(audio); return; }
      if (hitRect(rects.priceUp, x, y)) { if (game.setPrice(ui.panelSlot, 1)) playPop(audio); return; }
      if (hitRect(rects.upgrade, x, y)) {
        if (game.upgradeStall(ui.panelSlot)) { playBuild(audio); announce('Stall upgraded.'); }
        else playError(audio);
        return;
      }
      if (hitRect(rects.demolish, x, y)) {
        game.demolishStall(ui.panelSlot);
        playPop(audio);
        closePanel();
        return;
      }
      return;
    }
    if (ui.panel === 'staff') {
      if (hitRect(rects.close, x, y)) { closePanel(); return; }
      for (const key of ['cook', 'server', 'cleaner']) {
        if (hitRect(rects[`hire_${key}`], x, y)) {
          if (game.hire(key)) { playBuild(audio); announce(`${key} hired.`); }
          else playError(audio);
          return;
        }
      }
      return;
    }
    if (ui.panel === 'guests') {
      if (hitRect(rects.close, x, y)) { closePanel(); return; }
      return;
    }
    // No panel: top-bar buttons, then slots.
    if (hitRect(rects.staff, x, y)) { playPop(audio); s.panel = 'staff'; syncUi(); return; }
    if (hitRect(rects.guests, x, y)) { playPop(audio); s.panel = 'guests'; syncUi(); return; }
    if (hitRect(rects.speed, x, y)) { toggleSpeed(); return; }
    if (hitRect(rects.pause, x, y)) { togglePause(); return; }
    if (hitRect(rects.mute, x, y)) { toggleMute(); return; }
    for (let i = 0; i < 8; i += 1) {
      if (hitRect(rects[`slot_${i}`], x, y)) {
        s.selectedSlot = i;
        if (s.stalls[i]) {
          s.panel = 'stall';
          s.panelSlot = i;
        } else {
          s.panel = 'build';
          s.panelSlot = i;
        }
        playPop(audio);
        syncUi();
        return;
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const key = input.takeBuildingKey();
    if (key >= 0) {
      game.state.selectedBuilding = BUILDING_ORDER[key];
      syncUi();
    }
    if (actions & ACTION_MUTE) toggleMute();
    if (actions & ACTION_ESCAPE) {
      if (ui.panel) closePanel();
      else if (ui.screen === SCREEN_PLAY) togglePause();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (ui.screen === SCREEN_PLAY || ui.screen === SCREEN_PAUSED) togglePause();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (ui.screen === SCREEN_TITLE && !ui.panel) startGame();
      else if (ui.screen === SCREEN_PAUSED) togglePause();
      else if (ui.screen === SCREEN_PLAY) toggleSpeed();
    }
  }

  function step() {
    const events = game.step(STEP);
    if (events & EV_CUSTOMER_BOUGHT) playCoin(audio);
    if (events & EV_BUILT) playBuild(audio);
    if (events & EV_UPGRADED) playBuild(audio);
    if (events & EV_HIRED) playBuild(audio);
    if (events & EV_DAY_END) {
      playChime(audio);
      announce(`Day ${game.state.day - 1} done. Ledger ready.`);
    }
    if (events & EV_GAME_END) {
      playChime(audio);
      endGame();
    }
    syncUi();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    for (const click of input.takeClicks()) handleClick(click.x, click.y);
    handleActions();
    if (ui.screen === SCREEN_TITLE) {
      game.state.time += STEP;
    } else if (ui.screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      game.state.time += STEP;
    }
    rects = renderer.draw(game.state, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state.screen === SCREEN_PLAY) {
      game.state.screen = SCREEN_PAUSED;
      syncUi();
      announce('Paused.');
    }
  });

  announce('Senja Market Tycoon. Press Space or click Play to start.');
  requestAnimationFrame(frame);
}
