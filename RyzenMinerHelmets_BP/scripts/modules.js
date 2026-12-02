import { world, EquipmentSlot, ItemStack, MolangVariableMap } from "@minecraft/server";
import { HELMETS, MODULES, MODULE_BY_KEY, WRENCH_ID, ORES, SOUND } from "./config.js";
import { request } from "./lights.js";
import { getSettings } from "./settings.js";
import { playAt } from "./fx.js";
import { addStat } from "./stats.js";

/**
 * Helmet upgrade modules.
 *
 * Hold a module and use it while wearing a miner helmet to install it. The
 * Module Wrench takes the most recently installed module back out. Modules
 * are stored on the helmet item itself (dynamic property + lore), so they
 * stay with the helmet when it is dropped, traded or put in a chest.
 *
 *   beam     Beam Lens         light where you look (up to 12 blocks)
 *   scanner  Ore Scanner       points at the best ore within 6 blocks
 *   night    Night Optics      Night Vision while it is dark
 *   wide     Wide Lens         4 extra lights around you
 *   repair   Self-Repair Cell  repairs 1 durability every 20 s
 *   auto     Auto-Lamp         lamp turns itself on in the dark, off in daylight
 *   boost    Lumen Booster     +2 lamp brightness (max 15)
 */

const PROP = "ryzen:modules";
const SCAN_RADIUS = 6;
const NIGHT_VISION_TICKS = 400;

// ------------------------------------------------------------ pure helpers

/** @returns {string[]} module keys installed on the helmet */
export function getModules(helmet) {
  if (!helmet) return [];
  const raw = helmet.getDynamicProperty(PROP);
  if (typeof raw !== "string" || !raw) return [];
  return raw.split(",").filter((k) => MODULE_BY_KEY[k]);
}

/** Modules that come built into the helmet (they don't use a slot). */
export function builtinOf(helmet) {
  return HELMETS[helmet?.typeId]?.builtin ?? [];
}

/** Installed + built-in modules. */
export function activeModules(helmet) {
  return [...new Set([...builtinOf(helmet), ...getModules(helmet)])];
}

export function slotsOf(helmet) {
  return HELMETS[helmet?.typeId]?.slots ?? 0;
}

export function hasModule(helmet, key) {
  return getModules(helmet).includes(key);
}

/** Writes the module list + tooltip lore onto the helmet item. */
export function writeModules(helmet, keys) {
  helmet.setDynamicProperty(PROP, keys.join(","));
  const lore = keys.length
    ? [
        `§7Modules (${keys.length}/${slotsOf(helmet)}):`,
        ...keys.map((k) => `${MODULE_BY_KEY[k].color}• ${MODULE_BY_KEY[k].name}`),
      ]
    : [`§8Module slots: ${slotsOf(helmet)}`];
  const builtin = builtinOf(helmet);
  if (builtin.length) lore.unshift(`§5Built-in: ${builtin.map((k) => MODULE_BY_KEY[k].name).join(", ")}`);
  helmet.setLore(lore);
}

/**
 * Decide whether a module can be installed.
 * @returns {{ok: true, keys: string[]} | {ok: false, reason: string}}
 */
export function planInstall(helmet, moduleItemId) {
  const mod = MODULES[moduleItemId];
  if (!mod) return { ok: false, reason: "Not a helmet module." };
  if (!helmet) return { ok: false, reason: "Wear a miner helmet to install modules." };
  const keys = getModules(helmet);
  if (builtinOf(helmet).includes(mod.key))
    return { ok: false, reason: `This helmet already has ${mod.name} built in.` };
  if (keys.includes(mod.key)) return { ok: false, reason: `${mod.name} is already installed.` };
  const slots = slotsOf(helmet);
  if (keys.length >= slots) return { ok: false, reason: `No free module slots (${keys.length}/${slots}).` };
  return { ok: true, keys: [...keys, mod.key] };
}

// ------------------------------------------------------------ install / remove

function headHelmet(player) {
  const eq = player.getComponent("equippable");
  const head = eq?.getEquipment(EquipmentSlot.Head);
  return { eq, helmet: head && HELMETS[head.typeId] ? head : undefined };
}

function giveOrDrop(player, item) {
  const inv = player.getComponent("inventory")?.container;
  const left = inv ? inv.addItem(item) : item;
  if (left) player.dimension.spawnItem(left, player.location);
}

function install(player, item) {
  const { eq, helmet } = headHelmet(player);
  const plan = /** @type {any} */ (planInstall(helmet, item.typeId));
  if (!plan.ok) {
    player.onScreenDisplay.setActionBar(`§c${plan.reason}`);
    return;
  }
  writeModules(helmet, plan.keys);
  eq.setEquipment(EquipmentSlot.Head, helmet);
  // use up one module from the hand
  const hand = eq.getEquipment(EquipmentSlot.Mainhand);
  if (hand && hand.typeId === item.typeId) {
    if (hand.amount > 1) {
      hand.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, hand);
    } else {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
  }
  const mod = MODULES[item.typeId];
  addStat(player, "modules");
  if (getSettings(player).sounds) playAt(player.dimension, SOUND.install, player.getHeadLocation());
  player.onScreenDisplay.setActionBar(`${mod.color}${mod.name} §rinstalled §7(${plan.keys.length}/${slotsOf(helmet)})`);
}

function removeLast(player) {
  const { eq, helmet } = headHelmet(player);
  if (!helmet) {
    player.onScreenDisplay.setActionBar("§cWear a miner helmet to remove modules.");
    return;
  }
  const keys = getModules(helmet);
  const key = keys.pop();
  if (!key) {
    player.onScreenDisplay.setActionBar("§7This helmet has no modules.");
    return;
  }
  writeModules(helmet, keys);
  eq.setEquipment(EquipmentSlot.Head, helmet);
  giveOrDrop(player, new ItemStack(MODULE_BY_KEY[key].id, 1));
  // the wrench wears out a little
  const wrench = eq.getEquipment(EquipmentSlot.Mainhand);
  const dur = wrench?.typeId === WRENCH_ID ? wrench.getComponent("durability") : undefined;
  if (dur) {
    if (dur.damage + 1 >= dur.maxDurability) eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    else {
      dur.damage += 1;
      eq.setEquipment(EquipmentSlot.Mainhand, wrench);
    }
  }
  if (getSettings(player).sounds) playAt(player.dimension, SOUND.remove, player.getHeadLocation());
  player.onScreenDisplay.setActionBar(`§7Removed ${MODULE_BY_KEY[key].color}${MODULE_BY_KEY[key].name}`);
}

export function initModules() {
  world.afterEvents.itemUse.subscribe((event) => {
    const player = event.source;
    const item = event.itemStack;
    if (!item || player.typeId !== "minecraft:player") return;
    try {
      if (MODULES[item.typeId]) install(player, item);
      else if (item.typeId === WRENCH_ID) removeLast(player);
    } catch {
      // ignore
    }
  });
}

// ------------------------------------------------------------ module effects

const darkCache = new Map(); // playerId -> { tick, dark }

/** Underground (blocks overhead), night time, or not in the Overworld. Cached for 1 s. */
export function isDark(player, tick) {
  const c = darkCache.get(player.id);
  if (c && tick - c.tick < 20) return c.dark;
  let dark = true;
  try {
    if (player.dimension.id === "minecraft:overworld") {
      const head = player.getHeadLocation();
      const top = player.dimension.getTopmostBlock({ x: head.x, z: head.z });
      const covered = !!top && top.location.y > head.y + 1;
      const time = world.getTimeOfDay();
      const night = time >= 12800 && time <= 23200;
      dark = covered || night;
    }
  } catch {
    dark = true;
  }
  darkCache.set(player.id, { tick, dark });
  return dark;
}

const FACE = {
  Up: [0, 1, 0],
  Down: [0, -1, 0],
  North: [0, 0, -1],
  South: [0, 0, 1],
  East: [1, 0, 0],
  West: [-1, 0, 0],
};

function updateBeam(player, level) {
  const head = player.getHeadLocation();
  const v = player.getViewDirection();
  const spots = [];
  try {
    const hit = player.getBlockFromViewDirection({ maxDistance: 12 });
    if (hit) {
      const n = FACE[hit.face] ?? [0, 0, 0];
      const b = hit.block.location;
      spots.push({ x: b.x + n[0], y: b.y + n[1], z: b.z + n[2] });
    }
  } catch {
    // ignore
  }
  for (const d of [12, 9, 6]) spots.push({ x: head.x + v.x * d, y: head.y + v.y * d, z: head.z + v.z * d });
  // too close to the head light? skip the beam
  const first = spots[0];
  const dist = Math.hypot(first.x + 0.5 - head.x, first.y + 0.5 - head.y, first.z + 0.5 - head.z);
  if (dist < 2.5) return;
  request(`p:${player.id}:beam`, player.dimension.id, spots, level);
}

function updateWide(player, level) {
  const l = player.location;
  const offsets = [
    [3, 0],
    [-3, 0],
    [0, 3],
    [0, -3],
  ];
  offsets.forEach(([dx, dz], i) => {
    const spot = { x: l.x + dx, y: l.y + 1, z: l.z + dz };
    request(
      `p:${player.id}:wide${i}`,
      player.dimension.id,
      [spot, { ...spot, y: spot.y + 1 }, { ...spot, y: spot.y - 1 }],
      Math.max(1, level - 3),
    );
  });
}

/** Best ore near the player: highest tier, then closest. */
export function findBestOre(getTypeAt, center, radius) {
  let best;
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const info = ORES[getTypeAt(center.x + dx, center.y + dy, center.z + dz)];
        if (!info) continue;
        const dist = Math.hypot(dx, dy, dz);
        if (!best || info.tier > best.info.tier || (info.tier === best.info.tier && dist < best.dist)) {
          best = { info, dist, dx, dy, dz };
        }
      }
    }
  }
  return best;
}

function updateScanner(player, settings) {
  const head = player.getHeadLocation();
  const c = { x: Math.floor(head.x), y: Math.floor(head.y), z: Math.floor(head.z) };
  const dim = player.dimension;
  const best = findBestOre(
    (x, y, z) => {
      try {
        return dim.getBlock({ x, y, z })?.typeId;
      } catch {
        return undefined;
      }
    },
    c,
    SCAN_RADIUS,
  );
  if (!best) {
    player.onScreenDisplay.setActionBar("§8Ore Scanner: nothing nearby");
    return;
  }
  const where = best.dy < -1 ? " below" : best.dy > 1 ? " above" : "";
  player.onScreenDisplay.setActionBar(`§bOre Scanner: §f${best.info.label} §7${best.dist.toFixed(0)} blocks${where}`);
  if (settings.sounds) {
    try {
      player.playSound(SOUND.ping, { pitch: 0.7 + best.info.tier * 0.08, volume: 0.6 });
    } catch {
      // ignore
    }
  }
  if (settings.particles) {
    // a short trail of coloured sparks pointing at the ore, visible only to the wearer
    const len = best.dist || 1;
    const dir = {
      x: (best.dx + 0.5 - (head.x - c.x)) / len,
      y: (best.dy + 0.5 - (head.y - c.y)) / len,
      z: (best.dz + 0.5 - (head.z - c.z)) / len,
    };
    const vars = new MolangVariableMap();
    const [r, g, b] = best.info.color;
    vars.setColorRGB("variable.color", { red: r, green: g, blue: b });
    for (const d of [0.9, 1.3, 1.7, 2.1]) {
      try {
        player.spawnParticle(
          "ryzen:ore_pointer",
          { x: head.x + dir.x * d, y: head.y + dir.y * d - 0.2, z: head.z + dir.z * d },
          vars,
        );
      } catch {
        // ignore
      }
    }
  }
}

const nightGiven = new Set();

function updateNight(player, dark) {
  if (dark) {
    const e = player.getEffect("night_vision");
    if (!e || e.duration < 220) {
      player.addEffect("night_vision", NIGHT_VISION_TICKS, { amplifier: 0, showParticles: false });
    }
    nightGiven.add(player.id);
  } else if (nightGiven.has(player.id)) {
    nightGiven.delete(player.id);
    const e = player.getEffect("night_vision");
    if (e && e.duration <= NIGHT_VISION_TICKS) player.removeEffect("night_vision");
  }
}

function updateRepair(player, helmet) {
  const dur = helmet.getComponent("durability");
  if (!dur || dur.damage <= 0) return;
  dur.damage = Math.max(0, dur.damage - 1);
  player.getComponent("equippable")?.setEquipment(EquipmentSlot.Head, helmet);
}

/**
 * Called by the helmet lamp every update cycle.
 * @returns {boolean} whether Auto-Lamp says the lamp should be lit (true when no Auto-Lamp)
 */
const offsets = new Map();

/** Stable 0-38 even offset per player so scans don't all land on the same tick. */
export function playerOffset(id) {
  let o = offsets.get(id);
  if (o === undefined) {
    let h = 0;
    for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    o = (h % 20) * 2;
    offsets.set(id, o);
  }
  return o;
}

export function updateModules(player, helmet, tick, lampOn, level) {
  const keys = activeModules(helmet);
  if (!keys.length) return true;
  const settings = getSettings(player);
  const needDark = keys.includes("auto") || keys.includes("night");
  const dark = needDark ? isDark(player, tick) : true;
  const lit = lampOn && (!keys.includes("auto") || dark);

  if (lit && keys.includes("beam")) updateBeam(player, level);
  if (lit && keys.includes("wide")) updateWide(player, level);
  // spread the heavier work over different ticks for different players
  const t = tick + playerOffset(player.id);
  if (keys.includes("scanner") && t % 40 < 2) updateScanner(player, settings);
  if (keys.includes("night") && t % 20 < 2) updateNight(player, dark);
  if (keys.includes("repair") && t % 400 < 2) updateRepair(player, helmet);
  return keys.includes("auto") ? dark : true;
}

export function forgetModuleState(playerId) {
  darkCache.delete(playerId);
  offsets.delete(playerId);
  nightGiven.delete(playerId);
}
