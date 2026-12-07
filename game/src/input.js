// Keyboard and mouse input, read once per frame. Movement is WASD or arrows;
// Space passes, X shoots, Shift sprints; a mouse click shoots toward the
// cursor, a right-click passes toward it. Edge-triggered actions are taken
// once, so holding a key never fires twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false, right: false };
  let clicked = null;
  let rightClicked = null;

  function keyOf(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'Enter') actions |= ACTION_CONFIRM;
    if (k === ' ') actions |= ACTION_PASS;
    if (k === 'x' || k === 'c') actions |= ACTION_SHOOT;
    if (k === 'p' || k === 'Escape') actions |= ACTION_PAUSE;
    if (k === 'r') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyOf(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top, down: mouse.down, right: mouse.right };
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const p = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (e.button === 0) {
      mouse.down = true;
      clicked = p;
    } else if (e.button === 2) {
      mouse.right = true;
      rightClicked = p;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
    if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const n = Math.hypot(x, y);
        x /= n;
        y /= n;
      }
      return { x, y };
    },
    sprinting() {
      return keys.has('Shift');
    },
    mouse() {
      return mouse;
    },
    takeClick() {
      const c = clicked;
      clicked = null;
      return c;
    },
    takeRightClick() {
      const c = rightClicked;
      rightClicked = null;
      return c;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
