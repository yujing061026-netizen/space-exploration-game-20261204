// Keyboard and mouse: WASD or arrows thrust, click sets a navigation waypoint the ship
// steers itself toward, Space or Enter confirms, P or Escape pauses, M mutes.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const THRUST_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let waypoint = null;

  function keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  }
  function keyUp(event) {
    keys.delete(event.code);
  }
  function blur() {
    keys.clear();
  }
  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    waypoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', pointer);

  return {
    /** Thrust from the keys, or toward the waypoint when no key is held. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const dir = THRUST_KEYS[code];
        if (dir) { x += dir[0]; y += dir[1]; }
      }
      if (x !== 0 || y !== 0) {
        waypoint = null;
        return { x, y };
      }
      return { x: 0, y: 0 };
    },
    waypoint() {
      return waypoint;
    },
    clearWaypoint() {
      waypoint = null;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
