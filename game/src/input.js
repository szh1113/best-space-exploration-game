// Keyboard and mouse input for QELVARN. Keys are tracked by code so the
// game works with arrows or WASD; the mouse sets a nav beacon or clicks
// the on-screen buttons.

export function makeInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

const HANDLED_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyP', 'KeyR', 'KeyM', 'Enter',
]);

export function attachInput(input, canvas, onKey) {
  window.addEventListener('keydown', (event) => {
    if (HANDLED_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) {
      input.keys.add(event.code);
      if (onKey) onKey(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.clicked = true;
    input.mouse.clickX = x;
    input.mouse.clickY = y;
  });
}

export function consumeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}

export function keyDown(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}
