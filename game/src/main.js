// EMBERLINE — the live game shell: canvas setup, the menu/countdown/racing
// loop on a fixed 1/60 step, and the staged-screenshot entry point
// (?shot=<name> freezes a deterministic frame instead of running the loop).

import { RACE } from './config.js';
import { buildRaceTrack, makeRace, stepRace, DT } from './race.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { stageShot, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;

const track = buildRaceTrack();
const renderer = makeRenderer(canvas, track);
const input = makeInput();
input.attach();

let race = makeRace(track, (Date.now() % 100000) | 0);
let last = performance.now();
let acc = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += elapsed;
  while (acc >= DT) {
    if (race.mode === 'menu' && input.wasPressed('Enter')) {
      race.mode = 'countdown';
      race.countdown = RACE.countdownSeconds;
      race.countdownText = '3';
    }
    if (input.wasPressed('KeyR')) {
      race = makeRace(track, (Date.now() % 100000) | 0);
      race.mode = 'countdown';
      race.countdown = RACE.countdownSeconds;
      race.countdownText = '3';
    }
    stepRace(race, DT, () => input.drive());
    input.endFrame();
    acc -= DT;
  }
  renderer.draw(race);
  requestAnimationFrame(frame);
}

// Staged screenshot mode: ?shot=<name> runs the real sim with a fixed seed and
// the autopilot, then freezes the frame — no input, no animation loop.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && SHOT_NAMES.includes(shot)) {
  const staged = stageShot(shot, track);
  renderer.draw(staged);
} else {
  requestAnimationFrame(frame);
}
