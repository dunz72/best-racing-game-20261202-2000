// Keyboard (and menu keys) for EMBERLINE. Arrows or WASD to drive, Space to
// drift, Enter to start, R to restart, M to mute the (synthesised) engine hum.
// The game reads this state once per frame; held keys stay true until keyup.

export function makeInput() {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since the last frame (edge-triggered)
  const input = {
    keys,
    pressed,
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        if (!keys.has(e.code)) pressed.add(e.code);
        keys.add(e.code);
      });
      window.addEventListener('keyup', (e) => keys.delete(e.code));
      window.addEventListener('blur', () => keys.clear());
    },
    // Driving state for this frame: throttle/brake 0..1, steer -1..1, drift bool.
    drive() {
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return {
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        drift: keys.has('Space'),
      };
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
    },
  };
  return input;
}
