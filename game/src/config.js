// EMBERLINE — Night Circuit Racing: every number that tunes the game lives here.
// The track is a closed loop through these control points (world units, 1600 x 1000).
// Shape: long bottom straight, a tight hairpin on the right, S-curves across the
// top, a fast left sweeper — a lap you can recognise from one screenshot.

export const WORLD = { w: 1600, h: 1000 };

// Control points of the circuit centreline, in driving order. The start/finish
// line sits on the bottom straight, between points 0 and 1.
export const TRACK_POINTS = [
  [300, 800],
  [700, 825],
  [1100, 800],
  [1350, 700],
  [1400, 500],
  [1250, 380],
  [1000, 300],
  [750, 350],
  [600, 220],
  [400, 280],
  [250, 450],
  [200, 650],
];

export const ROAD_HALF_WIDTH = 58; // asphalt half-width (world units)
export const KERB_WIDTH = 14; // red/white kerb band outside the asphalt
export const SAMPLES = 720; // centreline samples around the loop

export const RACE = {
  laps: 3,
  rivals: 5,
  countdownSeconds: 3,
  // Car physics (world units / seconds).
  engineAccel: 620, // acceleration at full throttle
  brakeAccel: 980, // braking force
  reverseAccel: 320,
  maxSpeed: 560, // ~ top speed on the straight
  maxReverse: 140,
  drag: 0.35, // quadratic-ish drag coefficient (per second, scaled by speed)
  offTrackDrag: 2.6, // extra drag on grass
  grip: 9.0, // lateral velocity damping (higher = less slide)
  driftGrip: 2.2, // lateral damping while drifting (handbrake)
  steerRate: 2.9, // radians per second at low speed
  steerAtSpeed: 1.55, // radians per second at top speed
  driftSteerBoost: 1.45,
};

// The six cars on the grid: the player (ember orange) plus five rivals, each with
// its own silhouette colour, top speed and aggression. No licensed names.
export const CARS = [
  { name: 'YOU', color: '#ff7a1a', dark: '#c24e00', topSpeed: 1.0, aggression: 1.0, player: true },
  { name: 'NOVA', color: '#3ec6ff', dark: '#0f6fb0', topSpeed: 0.985, aggression: 0.9, player: false },
  { name: 'VESPER', color: '#ffd23e', dark: '#b08a00', topSpeed: 0.975, aggression: 1.0, player: false },
  { name: 'ORCHID', color: '#c77dff', dark: '#7a2fd0', topSpeed: 0.99, aggression: 0.85, player: false },
  { name: 'MOSS', color: '#7ee081', dark: '#2f8f3a', topSpeed: 0.97, aggression: 1.05, player: false },
  { name: 'SLATE', color: '#e8e8e8', dark: '#8a8a8a', topSpeed: 0.98, aggression: 0.95, player: false },
];

export const PALETTE = {
  grassDark: '#0d2b12',
  grassLight: '#123a19',
  asphalt: '#2b2f36',
  asphaltEdge: '#e8e8e8',
  kerbRed: '#d8352a',
  kerbWhite: '#f2f2f2',
  startLine: '#ffffff',
  night: '#070a12',
  hudPanel: 'rgba(5, 8, 16, 0.72)',
  hudText: '#f2f5ff',
  hudAccent: '#ffb347',
};
