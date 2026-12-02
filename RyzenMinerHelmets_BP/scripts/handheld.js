import { world, EquipmentSlot } from "@minecraft/server";
import { LIGHT_ITEMS } from "./config.js";
import { request } from "./lights.js";
import { getSettings } from "./settings.js";
import { playerLightSpots } from "./fx.js";

/**
 * Dynamic light from items:
 *  - held in the main hand or off hand
 *  - lying on the ground as dropped items (scanned around players)
 */

const DROPPED_SCAN_RADIUS = 24;
const MAX_DROPPED_LIGHTS_PER_PLAYER = 16;

function lightOf(item) {
  return item ? LIGHT_ITEMS[item.typeId] : undefined;
}

/** Called every update cycle for every player. */
export function updateHandheld(player) {
  if (!getSettings(player).handheld) return;
  const eq = player.getComponent("equippable");
  if (!eq) return;
  const main = lightOf(eq.getEquipment(EquipmentSlot.Mainhand));
  const off = lightOf(eq.getEquipment(EquipmentSlot.Offhand));
  const best = [main, off].filter(Boolean).sort((a, b) => b.light - a.light)[0];
  if (!best) return;
  request(`p:${player.id}:hand`, player.dimension.id, playerLightSpots(player), best.light, { wet: best.wet });
}

/** Called every 10 ticks. */
export function updateDroppedItems() {
  const seen = new Set();
  for (const player of world.getPlayers()) {
    if (!getSettings(player).dropped) continue;
    let count = 0;
    let items;
    try {
      items = player.dimension.getEntities({
        type: "minecraft:item",
        location: player.location,
        maxDistance: DROPPED_SCAN_RADIUS,
      });
    } catch {
      continue;
    }
    for (const entity of items) {
      if (count >= MAX_DROPPED_LIGHTS_PER_PLAYER) break;
      if (seen.has(entity.id)) continue;
      seen.add(entity.id);
      let info;
      try {
        info = lightOf(entity.getComponent("item")?.itemStack);
      } catch {
        info = undefined;
      }
      if (!info) continue;
      const l = entity.location;
      request(
        `i:${entity.id}`,
        entity.dimension.id,
        [
          { x: l.x, y: l.y + 0.25, z: l.z },
          { x: l.x, y: l.y + 1.1, z: l.z },
        ],
        Math.max(1, info.light - 1),
        { ttl: 14, wet: info.wet },
      );
      count++;
    }
  }
}
