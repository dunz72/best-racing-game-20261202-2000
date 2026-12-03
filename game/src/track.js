// The circuit: a closed Catmull-Rom spline through TRACK_POINTS, sampled into a
// dense centreline. Everything a car needs — where the road is, how far along the
// lap it is, how sharp the corner ahead is — comes from these samples.

import { TRACK_POINTS, ROAD_HALF_WIDTH, SAMPLES } from './config.js';

// One Catmull-Rom segment between p1 and p2, with p0 before and p3 after.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Build the sampled centreline: an array of { x, y, angle, cum } where cum is the
// distance along the loop in world units and angle is the road direction.
export function buildTrack() {
  const n = TRACK_POINTS.length;
  const raw = [];
  const perSegment = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      raw.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  const points = raw.map(([x, y]) => ({ x, y, angle: 0, cum: 0 }));
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    a.angle = Math.atan2(dy, dx);
    const seg = Math.hypot(dx, dy);
    a.cum = total;
    total += seg;
  }
  return { points, length: total };
}

// Find the nearest centreline sample to (x, y), searching a window around the
// caller's last known index (the track is a loop, so indices wrap). Returns
// { index, lateral, distance } where lateral is the signed distance from the
// centreline (positive = left of the driving direction).
export function nearestOnTrack(track, x, y, lastIndex) {
  const pts = track.points;
  const count = pts.length;
  const window = 48;
  let best = lastIndex;
  let bestDist = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((lastIndex + k) % count) + count) % count;
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const p = pts[best];
  // Lateral offset: cross product of road direction with (car - centreline).
  const rx = x - p.x;
  const ry = y - p.y;
  const lateral = -Math.sin(p.angle) * rx + Math.cos(p.angle) * ry;
  return { index: best, lateral, distance: Math.sqrt(bestDist) };
}

// Progress along the lap as a fraction 0..1 (0 = start line, which is sample 0).
export function progressOf(track, index) {
  return track.points[index].cum / track.length;
}

// How sharp the road is ahead of a sample: the angle change over the next
// ~90 world units, as a 0..1 sharpness (0 = straight, 1 = hairpin).
export function sharpnessAhead(track, index, aheadUnits = 90) {
  const pts = track.points;
  const count = pts.length;
  const step = Math.max(1, Math.floor((aheadUnits / track.length) * count));
  const a0 = pts[index].angle;
  const a1 = pts[(index + step) % count].angle;
  let diff = a1 - a0;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.min(1, Math.abs(diff) / 1.1);
}

// A point on the centreline `ahead` samples past `index`, shifted sideways by
// `lateral` world units. Used by the AI to aim at the racing line.
export function pointAhead(track, index, ahead, lateral) {
  const pts = track.points;
  const count = pts.length;
  const p = pts[((index + ahead) % count + count) % count];
  return {
    x: p.x - Math.sin(p.angle) * lateral,
    y: p.y + Math.cos(p.angle) * lateral,
    angle: p.angle,
  };
}

// True when (x, y) is on the asphalt (within the road half-width of the
// centreline). The kerb band just outside it is still drivable, grass is not.
export function isOnRoad(track, x, y, lastIndex) {
  const near = nearestOnTrack(track, x, y, lastIndex);
  return Math.abs(near.lateral) <= ROAD_HALF_WIDTH;
}
