// Keyboard and mouse: thrust keys, one-shot action keys, and click-to-fly.
// Clicking space sets an autopilot course; clicking a planet selects it.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_LAND = 8;
export const ACTION_MINE = 16;
export const ACTION_REFUEL = 32;
export const ACTION_SELL = 64;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function codeOf(event) {
    return event.code;
  }

  // Touch: a tap on the canvas acts like a click (set course / select site).
  canvas.addEventListener('touchstart', (event) => {
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches[0];
    if (touch) click = { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
  }, { passive: true });

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyQ') actions |= ACTION_SCAN;
    if (event.code === 'KeyE') actions |= ACTION_LAND;
    if (event.code === 'KeyR') actions |= ACTION_REFUEL;
    if (event.code === 'KeyB') actions |= ACTION_SELL;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  return {
    direction,
    mouse() {
      return mouse;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    mining() {
      return keys.has('Space');
    },
    // For the test hook: lets shots drive the ship without a real keyboard.
    press(code) {
      keys.add(code);
      if (code === 'Space') actions |= ACTION_CONFIRM;
      if (code === 'KeyQ') actions |= ACTION_SCAN;
      if (code === 'KeyE') actions |= ACTION_LAND;
    },
    release(code) {
      keys.delete(code);
    },
  };
}
