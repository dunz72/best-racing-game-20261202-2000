// The race state machine, shared by the live game (main.js) and the staged
// screenshots (shots.js): grid placement, countdown, lap counting, positions,
// the finish. One fixed step (1/60 s) so a staged run is reproducible.

import { CARS, RACE } from './config.js';
import { buildTrack, nearestOnTrack, progressOf, pointAhead } from './track.js';
import { makeCar, stepCar } from './car.js';
import { makeDriver, driveAI, driveAutopilot } from './ai.js';
import { mulberry32 } from './random.js';

export const DT = 1 / 60;

export function buildRaceTrack() {
  return buildTrack();
}

function gridSlot(track, i) {
  const back = 26 + Math.floor(i / 2) * 34;
  const side = i % 2 === 0 ? -24 : 24;
  const p = pointAhead(track, 0, -Math.round(back / 4), side);
  return { x: p.x, y: p.y, angle: p.angle };
}

export function makeRace(track, seed) {
  const rng = mulberry32(seed);
  const cars = CARS.map((def, i) => {
    const slot = gridSlot(track, i);
    return makeCar(def, slot.x, slot.y, slot.angle);
  });
  const drivers = cars
    .filter((c) => !c.def.player)
    .map((c, i) => makeDriver(c, rng, [-30, 28, -14, 34, -40][i]));
  return {
    track,
    cars,
    drivers,
    mode: 'menu',
    raceTime: 0,
    countdown: RACE.countdownSeconds,
    countdownText: '3',
    position: 6,
    results: [],
    blink: true,
    blinkTime: 0,
    seed,
  };
}

// One race step. `playerDrive` is a function (car, race) => drive input, or null
// to let the autopilot drive the player (used for staged shots).
export function stepRace(race, dt, playerDrive) {
  const track = race.track;
  if (race.mode === 'menu') {
    race.blinkTime += dt;
    if (race.blinkTime > 0.55) {
      race.blinkTime = 0;
      race.blink = !race.blink;
    }
    return;
  }
  if (race.mode === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    race.countdownText = race.countdown <= 0 ? 'GO!' : String(n);
    if (race.countdown <= -0.6) {
      race.mode = 'racing';
      for (const c of race.cars) c.lapStartTime = 0;
    }
    return;
  }
  if (race.mode !== 'racing') return;

  race.raceTime += dt;
  const player = race.cars.find((c) => c.def.player);
  const leader = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress)[0];

  for (const car of race.cars) {
    const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
    car.trackIndex = near.index;
    const onRoad = Math.abs(near.lateral) <= 58;
    let drive;
    if (car.def.player) {
      drive = playerDrive ? playerDrive(car, race) : driveAutopilot(car, track, dt, race.raceTime);
    } else {
      const driver = race.drivers.find((d) => d.car === car);
      drive = driveAI(driver, track, dt, leader.totalProgress, race.raceTime);
    }
    stepCar(car, drive, onRoad, dt);
    const near2 = nearestOnTrack(track, car.x, car.y, car.trackIndex);
    car.trackIndex = near2.index;
    // Progress must be monotonic: the nearest sample can jump across the
    // start line in either direction (samples on both sides are physically
    // close), so accumulate the wrapped delta instead of trusting the raw
    // fraction. A lap counts only when the accumulated progress passes a
    // whole lap — never from a single sample jump.
    const raw = progressOf(track, near2.index);
    if (car.prevProgress !== undefined) {
      let d = raw - car.prevProgress;
      if (d > 0.5) d -= 1;
      if (d < -0.5) d += 1;
      car.progressAccum = (car.progressAccum ?? 0) + d;
      const newLap = Math.floor(car.progressAccum) + 1;
      if (newLap > car.lap) {
        const lapTime = race.raceTime - car.lapStartTime;
        car.lastLapTime = lapTime;
        if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
        car.lapStartTime = race.raceTime;
        car.lap = newLap;
        if (car.lap > RACE.laps && !car.finished) {
          car.finished = true;
          car.finishTime = race.raceTime;
        }
      }
    }
    car.prevProgress = raw;
    car.progress = raw;
    car.totalProgress = car.progressAccum ?? 0;
  }

  const order = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress);
  race.position = order.indexOf(player) + 1;

  // Finish: when the player crosses the line, give the field a short window
  // to finish too, so the results table shows real finish times instead of
  // the same race time for everyone still running.
  if (player.finished && race.mode === 'racing') {
    if (race.finishTimer === undefined) race.finishTimer = 12;
    race.finishTimer -= dt;
    if (race.finishTimer <= 0) {
      race.mode = 'finished';
      // Finishers in the order they crossed the line (by finish time), then
      // the cars still running in track order. The title position comes from
      // this same order, so it can never disagree with the table.
      const finished = race.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
      const running = race.cars.filter((c) => !c.finished);
      running.sort((a, b) => b.totalProgress - a.totalProgress);
      race.results = [...finished, ...running].map((c) => ({
        name: c.name,
        time: c.finished ? c.finishTime : race.raceTime,
      }));
      race.position = race.results.findIndex((r) => r.name === 'YOU') + 1;
    }
  }
}

// Run the race for `seconds` of simulated time with the autopilot driving
// everyone (playerDrive null). Used by shots.js to reach a chosen moment.
export function simulate(race, seconds, playerDrive) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) {
    if (race.mode === 'finished') break;
    stepRace(race, DT, playerDrive);
  }
  return race;
}
