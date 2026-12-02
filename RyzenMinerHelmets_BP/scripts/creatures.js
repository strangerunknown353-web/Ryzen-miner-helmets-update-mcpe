import { world } from "@minecraft/server";
import { request } from "./lights.js";

/**
 * Cave Glowbugs carry their own light: every glowbug near a player lights the
 * block it is flying through (light 6, so caves stay spooky).
 */

export const GLOWBUG_ID = "ryzen:cave_glowbug";
const SCAN_RADIUS = 32;
const MAX_PER_PLAYER = 12;

/** Called every 10 ticks. */
export function updateGlowbugs() {
  const seen = new Set();
  for (const player of world.getPlayers()) {
    let bugs;
    try {
      bugs = player.dimension.getEntities({ type: GLOWBUG_ID, location: player.location, maxDistance: SCAN_RADIUS });
    } catch {
      continue;
    }
    let n = 0;
    for (const bug of bugs) {
      if (n >= MAX_PER_PLAYER) break;
      if (seen.has(bug.id)) continue;
      seen.add(bug.id);
      const l = bug.location;
      request(
        `g:${bug.id}`,
        bug.dimension.id,
        [
          { x: l.x, y: l.y + 0.2, z: l.z },
          { x: l.x, y: l.y + 1.2, z: l.z },
        ],
        6,
        { ttl: 14 },
      );
      n++;
    }
  }
}
