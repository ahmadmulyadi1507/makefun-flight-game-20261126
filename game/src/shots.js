// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (aim for the next ring, keep clear of balloons and hills), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot looks for a balloon in its way: the play
 * scene's pilot looks well ahead and threads every ring; the end scene's looks only a
 * moment ahead, so it is caught out once the balloons thicken, as a hurried player is.
 */
const HORIZON_PLAY = 1.6;
const HORIZON_END = 0.5;
const SAMPLE = 1 / 15;

/** Steer (-1, 0, 1) and pitch (-1, 0, 1) toward the next ring, dodging balloons. */
function autopilot(state, horizon) {
  const plane = state.plane;
  const ring = state.nextRing;
  let targetX = 0;
  let targetY = 26;
  if (ring) {
    targetX = ring.x;
    targetY = ring.y;
  }
  // A balloon straight ahead within the horizon: sidestep it.
  for (let i = 0; i < state.balloons.length; i += 1) {
    const balloon = state.balloons[i];
    if (!balloon.active) continue;
    const dz = plane.z - balloon.z;
    if (dz < 0 || dz > plane.speed * horizon + 30) continue;
    const dx = balloon.x - plane.x;
    const dy = balloon.y - plane.y;
    if (Math.abs(dx) < 9 && Math.abs(dy) < 9) {
      targetX = balloon.x + (dx >= 0 ? -14 : 14);
      if (Math.abs(targetY - balloon.y) < 9) targetY = balloon.y + 12;
      break;
    }
  }
  // A hill rising into the flight path: climb over it.
  const ground = plane.y - 6;
  if (ground < 10) targetY = Math.max(targetY, 24);
  const steer = targetX > plane.x + 2 ? 1 : targetX < plane.x - 2 ? -1 : 0;
  const pitch = targetY > plane.y + 2 ? 1 : targetY < plane.y - 2 ? -1 : 0;
  return { steer, pitch };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, 0, 0, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const pilot = autopilot(world.state, horizon);
    if (world.step(STEP, pilot.steer, pilot.pitch, false, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
