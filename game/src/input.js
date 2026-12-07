// Keyboard and mouse input for Langit Nusantara. The game reads this one
// object each frame; the canvas translates pointer pixels into world pixels
// through the view the renderer owns.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // Pointer in canvas CSS pixels, plus the click queue the game drains.
    pointerX: 0,
    pointerY: 0,
    clicks: [],
    // Edge-triggered actions, set by listeners and cleared by the game.
    pressedEnter: false,
    pressedScan: false,
    pressedRestart: false,
  };

  const KEY_ACTIONS = {
    Enter: 'pressedEnter',
    Space: 'pressedEnter',
    KeyE: 'pressedScan',
    KeyR: 'pressedRestart',
  };

  window.addEventListener('keydown', (event) => {
    const action = KEY_ACTIONS[event.code];
    if (action && !event.repeat) input[action] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    input.pointerX = event.clientX - rect.left;
    input.pointerY = event.clientY - rect.top;
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    input.clicks.push({ x: input.pointerX, y: input.pointerY });
  });

  return input;
}

/** Turn keys held this frame into ship controls. */
export function readControls(input) {
  const left = input.keys.has('ArrowLeft') || input.keys.has('KeyA');
  const right = input.keys.has('ArrowRight') || input.keys.has('KeyD');
  const thrust = input.keys.has('ArrowUp') || input.keys.has('KeyW');
  return {
    turn: (right ? 1 : 0) - (left ? 1 : 0),
    thrust,
    scan: input.pressedScan,
  };
}

/** Clear the edge-triggered flags after the game has read them. */
export function clearEdgeTriggers(input) {
  input.pressedEnter = false;
  input.pressedScan = false;
  input.pressedRestart = false;
}
