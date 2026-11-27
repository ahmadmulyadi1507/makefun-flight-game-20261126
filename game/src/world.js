// The game's rules and state, with no drawing and no browser in it: the plane, the
// rings to fly through, the balloons to dodge, the valley below, spawning, collisions,
// score, lives and level. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns. Ring and balloon positions are pure
// functions of their index, so the same seed always builds the same valley.

import {
  BALLOON,
  DISTANCE,
  LEVEL,
  LIVES,
  PLANE,
  POOL,
  RING,
  WORLD,
} from './config.js';

export const EVENT_RING = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_LEVEL = 8;

/** Deterministic hash of an integer index: a pseudo-random value in [0, 1). */
function hash01(index, salt) {
  const s = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createWorld(random) {
  // Valley shape, rolled once from the seed: four wave phases, the river's phase, and
  // six mountain peaks. Reset never re-rolls them, so the valley is the same every run.
  const p1 = random() * Math.PI * 2;
  const p2 = random() * Math.PI * 2;
  const p3 = random() * Math.PI * 2;
  const p4 = random() * Math.PI * 2;
  const p5 = random() * Math.PI * 2;
  const peaks = [];
  for (let i = 0; i < 6; i += 1) {
    peaks.push({
      x: -180 + random() * 360,
      z: -300 - random() * 3300,
      height: 26 + random() * 22,
      radius: 60 + random() * 60,
    });
  }

  /** The valley floor at (x, z): rolling hills, mountain peaks, a flat runway and river. */
  function terrainHeight(x, z) {
    let h = 5 * Math.sin(x * 0.021 + p1) * Math.cos(z * 0.013 + p2)
      + 3.5 * Math.sin(x * 0.047 + p3) * Math.sin(z * 0.029 + p4);
    for (let i = 0; i < peaks.length; i += 1) {
      const peak = peaks[i];
      const dx = (x - peak.x) / peak.radius;
      const dz = (z - peak.z) / peak.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < 4) h += peak.height * Math.exp(-d2);
    }
    // The runway strip is flat ground.
    const runwayX = Math.max(0, 1 - Math.abs(x) / 14);
    const runwayZ = z > -260 && z < 80 ? 1 : 0;
    const runway = runwayX * runwayZ;
    if (runway > 0) h *= 1 - runway;
    // The river carves a shallow channel.
    const riverX = 90 * Math.sin(z * 0.0035 + p5);
    const river = Math.max(0, 1 - Math.abs(x - riverX) / 8);
    if (river > 0) h = h * (1 - river) + 0.8 * river;
    return h;
  }

  function ringPosition(index) {
    return {
      x: 38 * Math.sin(index * 0.83 + p1),
      y: 26 + 18 * Math.sin(index * 0.57 + p2),
      z: RING.firstZ - index * RING.spacing,
    };
  }

  function balloonPosition(index) {
    return {
      x: -58 + 116 * hash01(index, 3),
      y: BALLOON.minY + (BALLOON.maxY - BALLOON.minY) * hash01(index, 7),
      z: BALLOON.firstZ - index * BALLOON.spacing - 60 * hash01(index, 11),
    };
  }

  const plane = {
    x: 0, y: 12, z: 0, vx: 0, vy: 0,
    speed: PLANE.baseSpeed, bank: 0, pitchVisual: 0,
    boost: PLANE.boostMax, invulnerable: 0,
  };
  const rings = [];
  for (let i = 0; i < POOL.rings; i += 1) {
    rings.push({ active: false, index: 0, x: 0, y: 0, z: 0, passed: false });
  }
  const balloons = [];
  for (let i = 0; i < POOL.balloons; i += 1) {
    balloons.push({ active: false, index: 0, x: 0, y: 0, z: 0, bob: 0 });
  }
  const state = {
    plane, rings, balloons,
    score: 0, ringsPassed: 0, streak: 0,
    lives: LIVES, level: 1, elapsed: 0,
    distance: 0, distanceScore: 0,
    heading: 0, nextRing: null,
  };
  let nextRingIndex = 0;
  let nextBalloonIndex = 0;

  function reset() {
    plane.x = 0;
    plane.y = 12;
    plane.z = 0;
    plane.vx = 0;
    plane.vy = 0;
    plane.speed = PLANE.baseSpeed;
    plane.bank = 0;
    plane.pitchVisual = 0;
    plane.boost = PLANE.boostMax;
    plane.invulnerable = 0;
    for (const ring of rings) ring.active = false;
    for (const balloon of balloons) balloon.active = false;
    state.score = 0;
    state.ringsPassed = 0;
    state.streak = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.distance = 0;
    state.distanceScore = 0;
    state.heading = 0;
    state.nextRing = null;
    nextRingIndex = 0;
    nextBalloonIndex = 0;
  }

  function freeRing() {
    for (let i = 0; i < rings.length; i += 1) if (!rings[i].active) return rings[i];
    return null;
  }

  function freeBalloon() {
    for (let i = 0; i < balloons.length; i += 1) if (!balloons[i].active) return balloons[i];
    return null;
  }

  function spawnRing() {
    const slot = freeRing();
    if (slot === null) return;
    const pos = ringPosition(nextRingIndex);
    slot.active = true;
    slot.index = nextRingIndex;
    slot.x = pos.x;
    slot.y = pos.y;
    slot.z = pos.z;
    slot.passed = false;
    nextRingIndex += 1;
  }

  function spawnBalloon() {
    const slot = freeBalloon();
    if (slot === null) return;
    const pos = balloonPosition(nextBalloonIndex);
    slot.active = true;
    slot.index = nextBalloonIndex;
    slot.x = pos.x;
    slot.y = pos.y;
    slot.z = pos.z;
    slot.bob = hash01(nextBalloonIndex, 5) * Math.PI * 2;
    nextBalloonIndex += 1;
  }

  function nearestRingAhead() {
    let best = null;
    for (let i = 0; i < rings.length; i += 1) {
      const ring = rings[i];
      if (!ring.active || ring.passed || ring.z > plane.z) continue;
      if (best === null || ring.z > best.z) best = ring;
    }
    return best;
  }

  /**
   * One fixed step. `steer` is -1, 0 or 1 (left, still, right); `pitch` is 1 for climb,
   * -1 for descend. With `harmless` set (the title screen's backdrop) the plane holds on
   * the runway and nothing touches it, scores or ends the game.
   */
  function step(dt, steer, pitch, boosting, harmless) {
    let events = 0;
    state.elapsed += dt;

    if (harmless) {
      // The title screen's backdrop: the plane holds on the runway, but the valley
      // ahead still fills in so the first rings are already in view.
      while (RING.firstZ - nextRingIndex * RING.spacing > plane.z - RING.ahead) spawnRing();
      while (BALLOON.firstZ - nextBalloonIndex * BALLOON.spacing > plane.z - BALLOON.ahead) spawnBalloon();
      state.nextRing = nearestRingAhead();
      return events;
    }

    const level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (level !== state.level) {
      state.level = level;
      events |= EVENT_LEVEL;
    }

    const wantBoost = boosting && plane.boost > 0;
    if (wantBoost) plane.boost = Math.max(0, plane.boost - PLANE.boostDrain * dt);
    else plane.boost = Math.min(PLANE.boostMax, plane.boost + PLANE.boostRegen * dt);
    plane.speed = (PLANE.baseSpeed + PLANE.speedPerLevel * (state.level - 1))
      * (wantBoost ? PLANE.boostMultiplier : 1);

    plane.vx += steer * PLANE.lateralAccel * dt;
    plane.vx -= plane.vx * PLANE.damping * dt;
    plane.vx = Math.max(-26, Math.min(26, plane.vx));
    plane.vy += pitch * PLANE.verticalAccel * dt;
    plane.vy -= plane.vy * PLANE.damping * dt;
    plane.vy = Math.max(-16, Math.min(16, plane.vy));

    const prevZ = plane.z;
    plane.x += plane.vx * dt;
    if (plane.x < -WORLD.halfWidth) { plane.x = -WORLD.halfWidth; plane.vx = Math.abs(plane.vx) * 0.4; }
    if (plane.x > WORLD.halfWidth) { plane.x = WORLD.halfWidth; plane.vx = -Math.abs(plane.vx) * 0.4; }
    plane.y += plane.vy * dt;
    plane.y = Math.max(WORLD.minAltitude, Math.min(WORLD.maxAltitude, plane.y));
    plane.z -= plane.speed * dt;
    state.distance = -plane.z;

    // Bank and pitch visuals ease toward the stick.
    const targetBank = -plane.vx / 26 * PLANE.maxBank;
    plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 6);
    const targetPitch = -plane.vy / 16 * PLANE.maxPitch;
    plane.pitchVisual += (targetPitch - plane.pitchVisual) * Math.min(1, dt * 6);

    if (plane.invulnerable > 0) plane.invulnerable = Math.max(0, plane.invulnerable - dt);

    // Spawn and recycle rings and balloons around the plane.
    while (RING.firstZ - nextRingIndex * RING.spacing > plane.z - RING.ahead) spawnRing();
    for (let i = 0; i < rings.length; i += 1) {
      if (rings[i].active && rings[i].z > plane.z + RING.behind) rings[i].active = false;
    }
    while (BALLOON.firstZ - nextBalloonIndex * BALLOON.spacing > plane.z - BALLOON.ahead) spawnBalloon();
    for (let i = 0; i < balloons.length; i += 1) {
      const balloon = balloons[i];
      if (!balloon.active) continue;
      balloon.bob += dt;
      if (balloon.z > plane.z + BALLOON.behind) balloon.active = false;
    }

    // Rings: crossing a ring's plane inside its circle scores; crossing outside breaks the streak.
    for (let i = 0; i < rings.length; i += 1) {
      const ring = rings[i];
      if (!ring.active || ring.passed) continue;
      if (prevZ > ring.z && plane.z <= ring.z) {
        const dx = plane.x - ring.x;
        const dy = plane.y - ring.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < RING.radius - 0.8) {
          ring.passed = true;
          state.ringsPassed += 1;
          state.streak += 1;
          state.score += RING.points + RING.streakBonus * (state.streak - 1);
          events |= EVENT_RING;
        } else {
          state.streak = 0;
        }
      }
    }

    // Balloons: a hit costs a life and a short invulnerable window.
    if (plane.invulnerable === 0) {
      for (let i = 0; i < balloons.length; i += 1) {
        const balloon = balloons[i];
        if (!balloon.active) continue;
        const dx = plane.x - balloon.x;
        const dy = plane.y - (balloon.y + Math.sin(balloon.bob * 0.8) * 1.5);
        const dz = plane.z - balloon.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < BALLOON.radius + 2.2) {
          state.lives -= 1;
          state.streak = 0;
          plane.invulnerable = PLANE.invulnerable;
          plane.speed = Math.max(PLANE.baseSpeed, plane.speed * 0.6);
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            return events;
          }
          break;
        }
      }
    }

    // Terrain: clipping a hill costs a life and bounces the plane back up.
    const ground = terrainHeight(plane.x, plane.z);
    if (plane.y <= ground + 2.2) {
      if (plane.invulnerable === 0) {
        state.lives -= 1;
        state.streak = 0;
        plane.invulnerable = PLANE.invulnerable;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          return events;
        }
      }
      plane.y = ground + 9;
      plane.vy = Math.max(plane.vy, 8);
    }

    // Distance points.
    const earned = Math.floor(state.distance / DISTANCE.every) * DISTANCE.points;
    if (earned > state.distanceScore) {
      state.score += earned - state.distanceScore;
      state.distanceScore = earned;
    }

    state.heading = (Math.atan2(plane.vx, plane.speed) * 180 / Math.PI + 360) % 360;
    state.nextRing = nearestRingAhead();
    return events;
  }

  reset();
  return { state, reset, step, terrainHeight };
}
