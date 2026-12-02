import { EquipmentSlot } from "@minecraft/server";
import { HELMETS, MINER_HELMET_TAG, SOUND } from "./config.js";
import { request } from "./lights.js";
import { getSettings, setSetting } from "./settings.js";
import { playAt, particleAt, playerLightSpots } from "./fx.js";
import { updateModules, writeModules, activeModules } from "./modules.js";

/**
 * Miner helmet lamp: brightness per material, double-tap-sneak toggle, equip
 * sound + first-time tip, low-durability flicker, dust motes, perks.
 */

const PROP_TIP_SHOWN = "ryzen:tip_shown";
const SHORT_TAP_TICKS = 6; // a "tap" is a sneak press shorter than this (holding sneak never toggles)
const DOUBLE_TAP_WINDOW_TICKS = 12; // second tap must end within this time of the first
const LOW_DURABILITY = 0.1;

/** playerId -> runtime state */
const state = new Map();

function getState(player) {
  let s = state.get(player.id);
  if (!s) {
    s = { wasSneaking: false, pressTick: -100, lastTapTick: -100, helmetId: "unset", lowWarnTick: -1000 };
    state.set(player.id, s);
  }
  return s;
}

export function forgetHelmetState(playerId) {
  state.delete(playerId);
}

export function getHelmet(player) {
  const head = player.getComponent("equippable")?.getEquipment(EquipmentSlot.Head);
  return head && head.hasTag(MINER_HELMET_TAG) ? head : undefined;
}

function durabilityLeft(item) {
  const d = item.getComponent("durability");
  if (!d || !d.maxDurability) return 1;
  return 1 - d.damage / d.maxDurability;
}

export function toggleLamp(player, on) {
  const settings = getSettings(player);
  const turnOn = on ?? !settings.lamp;
  setSetting(player, "lamp", turnOn);
  if (settings.sounds) playAt(player.dimension, turnOn ? SOUND.on : SOUND.off, player.getHeadLocation());
  player.onScreenDisplay.setActionBar(turnOn ? "§eMiner lamp: §aON" : "§eMiner lamp: §7OFF");
}

/**
 * Double-tap detection: returns true when the second of two quick sneak taps
 * is released. Long presses (crouch-walking along a ledge) reset it, so the
 * lamp no longer switches off by accident while mining.
 */
export function sneakDoubleTap(s, sneaking, tick) {
  let fired = false;
  if (sneaking && !s.wasSneaking) {
    s.pressTick = tick;
  } else if (!sneaking && s.wasSneaking) {
    const held = tick - s.pressTick;
    if (held > SHORT_TAP_TICKS) {
      s.lastTapTick = -100;
    } else if (tick - s.lastTapTick <= DOUBLE_TAP_WINDOW_TICKS) {
      fired = true;
      s.lastTapTick = -100; // a third tap starts a new double-tap
    } else {
      s.lastTapTick = tick;
    }
  }
  s.wasSneaking = sneaking;
  return fired;
}

function handleSneakToggle(player, s, tick, helmet) {
  if (sneakDoubleTap(s, player.isSneaking, tick) && helmet) toggleLamp(player);
}

function handleEquip(player, s, helmet, settings) {
  const id = helmet?.typeId;
  const justJoined = s.helmetId === "unset"; // already wearing it when joining/respawning: no clank
  if (id && id !== s.helmetId) {
    // first time this helmet is worn: show its free module slots in the tooltip
    if (helmet.getDynamicProperty("ryzen:modules") === undefined) {
      try {
        writeModules(helmet, []);
        player.getComponent("equippable")?.setEquipment(EquipmentSlot.Head, helmet);
      } catch {
        // ignore
      }
    }
    if (settings.sounds && !justJoined) playAt(player.dimension, SOUND.equip, player.getHeadLocation());
    if (player.getDynamicProperty(PROP_TIP_SHOWN) !== true) {
      player.setDynamicProperty(PROP_TIP_SHOWN, true);
      player.sendMessage("§6[Miner Helmets]§r Quickly tap §esneak§r twice to switch your lamp on or off.");
    }
  }
  s.helmetId = id;
}

/** Called every update cycle for every player. */
export function updateHelmet(player, tick) {
  const s = getState(player);
  const settings = getSettings(player);
  const helmet = getHelmet(player);
  handleEquip(player, s, helmet, settings);
  handleSneakToggle(player, s, tick, helmet);
  if (!helmet) return;

  let level = (HELMETS[helmet.typeId] ?? { light: 14 }).light;
  if (activeModules(helmet).includes("boost")) level = Math.min(15, level + 2);
  // upgrade modules run even with the lamp off (scanner, night optics, repair)
  const autoLampLit = updateModules(player, helmet, tick, settings.lamp, level);
  if (!settings.lamp || !autoLampLit) return;

  if (durabilityLeft(helmet) <= LOW_DURABILITY) {
    if (tick - s.lowWarnTick >= 200) {
      s.lowWarnTick = tick;
      player.onScreenDisplay.setActionBar("§cYour miner helmet is about to break!");
    }
    if (Math.random() < 0.18) {
      if (settings.sounds && Math.random() < 0.35) playAt(player.dimension, SOUND.flicker, player.getHeadLocation());
      return; // dark for this cycle
    }
    if (Math.random() < 0.3) level = 10;
  }

  request(`p:${player.id}:helmet`, player.dimension.id, playerLightSpots(player), level);

  if (settings.particles && tick % 10 === 0) {
    const head = player.getHeadLocation();
    const v = player.getViewDirection();
    particleAt(player.dimension, "ryzen:lamp_motes", {
      x: head.x + v.x * 1.6,
      y: head.y + v.y * 1.6,
      z: head.z + v.z * 1.6,
    });
  }
}

/** Called every 2 seconds. */
export function applyPerks(player) {
  const helmet = getHelmet(player);
  const perk = helmet && HELMETS[helmet.typeId]?.perk;
  if (perk === "haste") {
    player.addEffect("haste", 60, { amplifier: 0, showParticles: false });
  } else if (perk === "no_darkness") {
    if (player.getEffect("darkness")) player.removeEffect("darkness");
  }
}
