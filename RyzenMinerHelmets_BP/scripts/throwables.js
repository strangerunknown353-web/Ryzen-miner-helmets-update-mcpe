import { world, system } from "@minecraft/server";
import { SOUND } from "./config.js";
import { request } from "./lights.js";
import { playAt, particleAt } from "./fx.js";

/**
 * Glow Bomb: a throwable that bursts on impact and lights up the area around
 * it (a bright centre plus 8 surrounding lights) for 30 seconds.
 */

export const GLOW_BOMB_ENTITY = "ryzen:glow_bomb";
const GLOW_TICKS = 600; // 30 s
const RING = [
  [0, 0, 0, 15],
  [4, 0, 0, 12],
  [-4, 0, 0, 12],
  [0, 0, 4, 12],
  [0, 0, -4, 12],
  [3, 2, 3, 10],
  [-3, 2, 3, 10],
  [3, 2, -3, 10],
  [-3, 2, -3, 10],
];

let bombCounter = 0;

/** Light spots for a burst at `loc` (each with fallbacks one block up/down). */
export function glowSpots(loc) {
  return RING.map(([dx, dy, dz, level]) => {
    const p = { x: loc.x + dx, y: loc.y + dy + 0.5, z: loc.z + dz };
    return { level, candidates: [p, { ...p, y: p.y + 1 }, { ...p, y: p.y - 1 }, { ...p, y: p.y + 2 }] };
  });
}

function burst(dimension, loc) {
  const id = ++bombCounter;
  glowSpots(loc).forEach((spot, i) => {
    request(`b:${id}:${i}`, dimension.id, spot.candidates, spot.level, { ttl: GLOW_TICKS });
  });
  particleAt(dimension, "ryzen:glow_burst", loc);
  playAt(dimension, SOUND.glowBomb, loc);
  // a few lingering sparkles while it glows
  let n = 0;
  const handle = system.runInterval(() => {
    particleAt(dimension, "ryzen:lamp_motes", { x: loc.x, y: loc.y + 1, z: loc.z });
    if (++n >= GLOW_TICKS / 20) system.clearRun(handle);
  }, 20);
}

function removeProjectile(event) {
  try {
    event.projectile.remove();
  } catch {
    // already gone - the entity also despawns itself after 10 s
  }
}

function isGlowBomb(event) {
  try {
    return event.projectile?.typeId === GLOW_BOMB_ENTITY;
  } catch {
    return false;
  }
}

export function initThrowables() {
  world.afterEvents.projectileHitBlock.subscribe((event) => {
    if (!isGlowBomb(event)) return;
    removeProjectile(event);
    try {
      const face = event.getBlockHit().face;
      const l = event.location;
      // step back out of the block that was hit
      const back = {
        Up: [0, 0.5, 0],
        Down: [0, -0.5, 0],
        North: [0, 0, -0.5],
        South: [0, 0, 0.5],
        East: [0.5, 0, 0],
        West: [-0.5, 0, 0],
      }[face] ?? [0, 0, 0];
      burst(event.dimension, { x: l.x + back[0], y: l.y + back[1], z: l.z + back[2] });
    } catch {
      burst(event.dimension, event.location);
    }
  });
  world.afterEvents.projectileHitEntity.subscribe((event) => {
    if (!isGlowBomb(event)) return;
    removeProjectile(event);
    burst(event.dimension, event.location);
  });
}
