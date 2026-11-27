// Aero Ring Rush — every tuning number and colour in one place.
// The plane flies toward -Z over a long procedural valley. All distances are metres,
// all speeds m/s, all times seconds. The simulation runs at a fixed 1/60 s step.

export const STEP = 1 / 60;

/** The valley the game plays in: how far the plane may stray sideways, how high it may climb. */
export const WORLD = {
  halfWidth: 70,
  minAltitude: 6,
  maxAltitude: 100,
  terrainLength: 4000,
  terrainWidth: 520,
};

export const PLANE = {
  /** Forward speed at level 1, and how much each level adds. */
  baseSpeed: 28,
  speedPerLevel: 2,
  maxLevel: 10,
  /** Boost multiplies forward speed while Shift is held. */
  boostMultiplier: 1.5,
  boostMax: 100,
  boostDrain: 45,
  boostRegen: 18,
  /** Lateral and vertical acceleration from the stick, and how quickly speed bleeds off. */
  lateralAccel: 55,
  verticalAccel: 42,
  damping: 1.6,
  /** How far the plane banks visually for a full stick deflection, in radians. */
  maxBank: 0.85,
  maxPitch: 0.5,
  invulnerable: 2,
};

export const RING = {
  radius: 7,
  /** First ring ahead of the runway, then one every `spacing` metres. */
  firstZ: -160,
  spacing: 110,
  points: 100,
  streakBonus: 10,
  /** How far ahead of the plane rings are generated, and behind it recycled. */
  ahead: 700,
  behind: 120,
};

export const BALLOON = {
  radius: 4.5,
  /** First balloon, then one every `spacing` metres (jittered by the seeded RNG). */
  firstZ: -260,
  spacing: 150,
  minY: 22,
  maxY: 64,
  ahead: 700,
  behind: 120,
};

export const LIVES = 3;

/** Seconds of play per level; speed and obstacle density stop growing at the last level. */
export const LEVEL = { seconds: 25, max: 10 };

/** Points for every `distancePointsEvery` metres flown. */
export const DISTANCE = { every: 25, points: 1 };

/** How many rings and balloons can exist at once; the pools are allocated once, at boot. */
export const POOL = { rings: 10, balloons: 24 };

export const PALETTE = {
  skyTop: '#2b6cb0',
  skyHorizon: '#cfe8ff',
  sun: '#fff3c4',
  terrainLow: '#4c9a4c',
  terrainHigh: '#7fb069',
  terrainRock: '#8d99ae',
  river: '#3d8bfd',
  sand: '#e9d8a6',
  runway: '#343a40',
  runwayMark: '#f8f9fa',
  treeTrunk: '#6b4423',
  treeTop: '#2d6a4f',
  planeBody: '#e63946',
  planeWing: '#f1faee',
  planeGlass: '#48cae4',
  ring: '#ffc300',
  ringPassed: '#06d6a0',
  balloon: '#ef476f',
  cloud: '#ffffff',
  hudPanel: 'rgba(8, 20, 35, 0.62)',
  hudText: '#eef6ff',
  hudAccent: '#7fd4ff',
  hudAmber: '#ffc857',
  hudDanger: '#ff6b6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sky-ring-rush.best';
