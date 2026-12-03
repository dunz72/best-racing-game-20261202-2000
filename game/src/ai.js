// Rival AI and the player autopilot (used for staged screenshots). Every driver
// aims at a point on the racing line ahead of it, brakes for sharp corners, and
// keeps a personal lateral offset so the field spreads across the road instead
// of queuing in one line. Rubber-banding keeps the pack close for a whole race:
// a rival behind the player is a touch faster, one ahead a touch slower.

import { RACE } from './config.js';
import { pointAhead, sharpnessAhead } from './track.js';

// Per-rival state: its racing-line offset and a small wobble so no two rivals
// drive the same line.
export function makeDriver(car, rng, offset) {
  return {
    car,
    offset,
    wobble: rng() * Math.PI * 2,
    wobbleSpeed: 0.4 + rng() * 0.5,
    time: 0,
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Drive one step for a rival. `leaderProgress` is the race leader's total
// progress (for rubber-banding); `playerProgress` is the player's, used the
// same way when the rival is the leader.
export function driveAI(driver, track, dt, leaderProgress, raceTime) {
  const car = driver.car;
  driver.time += dt;
  const ahead = 26;
  const lateral =
    driver.offset + Math.sin(driver.time * driver.wobbleSpeed + driver.wobble) * 12;
  const target = pointAhead(track, car.trackIndex, ahead, lateral);

  // Steer toward the target point.
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Brake for the corner ahead: the sharper it is, the slower the target speed.
  const sharp = sharpnessAhead(track, car.trackIndex, 110);
  const cornerSpeed = RACE.maxSpeed * car.def.topSpeed * (1 - sharp * 0.62);
  // Rubber-band: up to +/-6% around the pack.
  const gap = leaderProgress - car.totalProgress;
  const band = Math.max(-0.06, Math.min(0.06, gap * 0.02));
  const targetSpeed = cornerSpeed * (1 + band);

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 40 ? 1 : 0;
  // Drift only on the hairpin, when the rival is feeling brave.
  const drift = sharp > 0.75 && car.def.aggression > 0.9 && Math.abs(steer) > 0.5;
  return { throttle, brake, steer, drift };
}

// The autopilot drives the player car the same way (used by shots.js to stage
// a frame, and by the menu attract mode). It is just an AI driver with no
// rubber-band and a centred line.
export function driveAutopilot(car, track, dt, raceTime) {
  const driver = { car, offset: 0, wobble: 0, wobbleSpeed: 0, time: raceTime };
  return driveAI(driver, track, dt, car.totalProgress, raceTime);
}
