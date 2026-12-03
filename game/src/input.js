// Keyboard and pointer input. Held keys give nothing here (the game is
// click-driven); one-shot presses are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// Pointer clicks are queued with their logical (1280x720) coordinates.
import { BUILDING_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_SPEED = 8;
export const ACTION_ESCAPE = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP']);
const MUTE = new Set(['KeyM']);
const ESCAPE = new Set(['Escape']);

export function createInput(canvas) {
  let actions = 0;
  let buildingKey = -1; // index into BUILDING_ORDER pressed this frame
  const clicks = []; // {x, y} in logical coordinates
  let hover = { x: -1, y: -1 };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (ESCAPE.has(event.code)) actions |= ACTION_ESCAPE;
    else if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= BUILDING_ORDER.length) buildingKey = n - 1;
    } else return;
    event.preventDefault();
  });
  canvas.addEventListener('pointerdown', (event) => {
    clicks.push(toLogical(event));
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = toLogical(event);
  });
  window.addEventListener('blur', () => {
    // A key released while the tab is hidden never sends keyup: nothing held.
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeBuildingKey() {
      const taken = buildingKey;
      buildingKey = -1;
      return taken;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    hover() {
      return hover;
    },
  };
}

/** True when the point is inside the rect. */
export function hitRect(rect, x, y) {
  return rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}
