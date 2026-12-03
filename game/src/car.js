// One racing car: position, heading, speed, and the arcade physics that make it
// feel like a race car — throttle, braking, steering that tightens as you slow,
// a handbrake drift that trades grip for rotation, and grass that eats speed.

import { RACE } from './config.js';

export function makeCar(def, x, y, angle) {
  return {
    def,
    name: def.name,
    color: def.color,
    dark: def.dark,
    x,
    y,
    angle, // heading, radians
    speed: 0, // signed forward speed (world units / second)
    lateralSpeed: 0, // sideways slide, for drift feel and tyre marks
    drifting: false,
    offRoad: false,
    // Race state, filled in by the race controller.
    lap: 1,
    progress: 0, // 0..1 along the current lap
    trackIndex: 0,
    totalProgress: 0, // laps + progress, for ranking
    finished: false,
    finishTime: 0,
    bestLap: 0,
    lapStartTime: 0,
    lastLapTime: 0,
    // Visual trail of tyre marks while drifting.
    marks: [],
  };
}

// Drive one physics step (dt seconds). `drive` is { throttle, brake, steer,
// drift } with throttle/brake 0..1 and steer -1..1. `onRoad` says whether the
// car is on asphalt this step.
export function stepCar(car, drive, onRoad, dt) {
  const topSpeed = RACE.maxSpeed * car.def.topSpeed;
  const drifting = drive.drift && Math.abs(car.speed) > 120;

  // Longitudinal: engine, brake, reverse, drag.
  if (drive.throttle > 0) car.speed += RACE.engineAccel * drive.throttle * dt;
  if (drive.brake > 0) {
    if (car.speed > 20) car.speed -= RACE.brakeAccel * drive.brake * dt;
    else car.speed -= RACE.reverseAccel * drive.brake * dt;
  }
  // Drag grows with speed; grass drags much harder.
  const drag = RACE.drag * (Math.abs(car.speed) / topSpeed) + (onRoad ? 0 : RACE.offTrackDrag);
  car.speed -= car.speed * drag * dt;
  if (car.speed > topSpeed) car.speed = topSpeed;
  if (car.speed < -RACE.maxReverse) car.speed = -RACE.maxReverse;
  if (Math.abs(car.speed) < 4 && drive.throttle === 0 && drive.brake === 0) car.speed = 0;

  // Steering: tighter at low speed, looser at the top end; drift sharpens it.
  const speedFactor = 1 - Math.min(1, Math.abs(car.speed) / topSpeed) * 0.55;
  let steerRate = (RACE.steerRate - (RACE.steerRate - RACE.steerAtSpeed) * (1 - speedFactor)) * speedFactor;
  if (drifting) steerRate *= RACE.driftSteerBoost;
  const direction = car.speed >= 0 ? 1 : -1;
  car.angle += drive.steer * steerRate * direction * dt;

  // Lateral slide: grip kills sideways velocity, drift lets it live.
  const grip = drifting ? RACE.driftGrip : RACE.grip;
  car.lateralSpeed *= Math.max(0, 1 - grip * dt);
  if (drifting) car.lateralSpeed += drive.steer * 260 * dt;

  // Integrate: forward motion plus the slide, perpendicular to the heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  car.x += (fx * car.speed - fy * car.lateralSpeed) * dt;
  car.y += (fy * car.speed + fx * car.lateralSpeed) * dt;

  car.drifting = drifting;
  car.offRoad = !onRoad;

  // Record a tyre mark while drifting hard.
  if (drifting && Math.abs(car.lateralSpeed) > 60) {
    car.marks.push({ x: car.x, y: car.y, angle: car.angle, life: 1.6 });
    if (car.marks.length > 90) car.marks.shift();
  }
  for (const m of car.marks) m.life -= dt;
  while (car.marks.length > 0 && car.marks[0].life <= 0) car.marks.shift();
}

// Speed in km/h for the readout (world units are roughly decimetres here, so
// the number reads like a real race car: 560 u/s ≈ 201 km/h).
export function speedKmh(car) {
  return Math.max(0, Math.round((Math.abs(car.speed) * 3600) / 10000));
}
