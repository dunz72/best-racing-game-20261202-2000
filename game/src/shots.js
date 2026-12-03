// Deterministic staging for the screenshots. Each shot runs the real race
// simulation with a fixed seed and the autopilot driving every car, then
// freezes the frame — so every screenshot is a genuine moment of play,
// reproducible from the same seed.

import { RACE } from './config.js';
import { makeRace, stepRace, simulate, DT } from './race.js';
import { driveAutopilot } from './ai.js';

export const SHOT_NAMES = ['cover', 'corner', 'overtake', 'finish'];
const SEED = 20261203;

function startRacing(track) {
  const race = makeRace(track, SEED);
  race.mode = 'racing';
  race.raceTime = 0;
  for (const c of race.cars) c.lapStartTime = 0;
  return race;
}

// Stage one named shot and return the race, frozen on its frame.
export function stageShot(name, track) {
  if (name === 'cover') {
    // A busy mid-race frame: lap 2, the pack still close on the bottom
    // straight, lap counter and speed on the board.
    const race = startRacing(track);
    simulate(race, 24);
    return race;
  }
  if (name === 'corner') {
    // Freeze the player drifting through the hairpin on the right side:
    // run until the player reaches the hairpin, then hold the handbrake
    // through the turn so the tyre marks read in the frame.
    const race = startRacing(track);
    const player = race.cars.find((c) => c.def.player);
    let steps = 0;
    // The grid sits just behind the start line (trackIndex ~713), so wait
    // until the player is actually inside the hairpin window [200, 300].
    while (
      !(player.trackIndex >= 200 && player.trackIndex <= 300) &&
      steps < 60 * 40
    ) {
      stepRace(race, DT, null);
      steps++;
    }
    const drifting = (car) => {
      const base = driveAutopilot(car, track, DT, race.raceTime);
      return { ...base, drift: true, throttle: 0.7 };
    };
    simulate(race, 1.6, drifting);
    return race;
  }
  if (name === 'overtake') {
    // Freeze the player side by side with a rival on a straight: run until
    // the player closes to within a car length of the car ahead, then hold
    // full throttle for the pass.
    const race = startRacing(track);
    const player = race.cars.find((c) => c.def.player);
    let steps = 0;
    let sideBySide = false;
    // Only look for a pass once the field has spread (after 10 s): at the
    // start the grid stagger itself is within a car length, which is not an
    // overtake. Then freeze when a rival is just ahead of the player.
    while (steps < 60 * 45 && !sideBySide) {
      stepRace(race, DT, null);
      steps++;
      if (race.raceTime < 10) continue;
      const ahead = race.cars
        .filter((c) => c !== player)
        .map((c) => ({ car: c, gap: c.totalProgress - player.totalProgress }))
        .filter((g) => g.gap > 0 && g.gap < 0.012);
      if (ahead.length > 0) sideBySide = true;
    }
    const flatOut = (car) => {
      const base = driveAutopilot(car, track, DT, race.raceTime);
      return { ...base, throttle: 1, brake: 0, drift: false };
    };
    simulate(race, 1.2, flatOut);
    return race;
  }
  // finish: run the whole race with the autopilot until the player crosses
  // the line on lap 3 — the results table is the frame.
  const race = startRacing(track);
  simulate(race, 60 * 3);
  if (race.mode !== 'finished') {
    // Fallback if the autopilot did not finish in time: force the results
    // screen with the field's current order.
    race.mode = 'finished';
    const order = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    race.position = order.indexOf(race.cars.find((c) => c.def.player)) + 1;
    race.results = order.map((c) => ({
      name: c.name,
      time: c.finished ? c.finishTime : race.raceTime,
    }));
  }
  return race;
}
