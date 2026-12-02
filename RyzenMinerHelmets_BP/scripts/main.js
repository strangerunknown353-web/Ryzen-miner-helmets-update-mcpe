import { world, system } from "@minecraft/server";
import { UPDATE_INTERVAL_TICKS } from "./config.js";
import { flush, releasePrefix } from "./lights.js";
import { updateHelmet, applyPerks, forgetHelmetState } from "./helmets.js";
import { updateHandheld, updateDroppedItems } from "./handheld.js";
import { initFlares } from "./flares.js";
import { initModules, forgetModuleState } from "./modules.js";
import { initThrowables } from "./throwables.js";
import { updateGlowbugs } from "./creatures.js";
import { initStats, forgetStats } from "./stats.js";
import { initHandbook } from "./handbook.js";
import { forgetPlayer } from "./settings.js";

/**
 * RyzenMinerHelmets 3.0.0 - entry point.
 *
 *  config.js    IDs, light levels, light-emitting items
 *  settings.js  per-player settings (lamp, held/dropped item light, particles, sounds)
 *  lights.js    light manager: merges every light request, places/cleans light blocks
 *  helmets.js   helmet lamp, toggle, low-durability flicker, perks
 *  handheld.js  light from held items and glowing dropped items
 *  flares.js    Miner's / Soul / Signal Flares
 *  throwables.js Glow Bomb
 *  creatures.js Cave Glowbug light
 *  stats.js     mining statistics
 *  handbook.js  Miner's Handbook menu + /scriptevent shortcuts
 *  modules.js   helmet upgrade modules (beam, ore scanner, night optics, wide lens, self-repair, auto-lamp)
 */

system.runInterval(() => {
  const tick = system.currentTick;
  for (const player of world.getPlayers()) {
    try {
      updateHelmet(player, tick);
      updateHandheld(player);
    } catch {
      // One player's error must never stop the loop for everyone else.
    }
  }
  if (tick % 10 < UPDATE_INTERVAL_TICKS) {
    try {
      updateDroppedItems();
      updateGlowbugs();
    } catch {
      // ignore
    }
  }
  try {
    flush();
  } catch {
    // ignore
  }
}, UPDATE_INTERVAL_TICKS);

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    try {
      applyPerks(player);
    } catch {
      // ignore
    }
  }
}, 40);

// A player's lights expire on their own a few ticks after they stop asking;
// releasing them here just makes it immediate.
world.beforeEvents.playerLeave.subscribe((event) => {
  const id = event.player.id;
  system.run(() => {
    releasePrefix(`p:${id}:`);
    forgetHelmetState(id);
    forgetPlayer(id);
    forgetModuleState(id);
    forgetStats(id);
  });
});

initFlares();
initModules();
initThrowables();
initStats();
initHandbook();
