import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { HELMETS, MODULE_BY_KEY } from "./config.js";
import { getSettings, setSetting, DEFAULTS } from "./settings.js";
import { getHelmet, toggleLamp } from "./helmets.js";
import { activeModules, builtinOf, getModules, slotsOf } from "./modules.js";
import { getStats } from "./stats.js";
import { stats as lightStats } from "./lights.js";

/**
 * Miner's Handbook: a menu opened by using the Handbook item (or with
 * `/scriptevent ryzen:handbook`). Pages: guide, my helmet, settings, stats.
 *
 * Chat shortcuts (work in any world with cheats or for operators):
 *   /scriptevent ryzen:lamp          toggle your lamp
 *   /scriptevent ryzen:handbook      open the handbook
 *   /scriptevent ryzen:stats         print your stats in chat
 */

export const HANDBOOK_ID = "ryzen:miner_handbook";

const SETTING_LABELS = {
  lamp: "Helmet lamp on",
  handheld: "Light from held items",
  dropped: "Light from dropped items",
  particles: "Particles (motes, sparks)",
  sounds: "Sounds",
};

const GUIDE = [
  [
    "Miner Helmets",
    "Craft a helmet with 5 of a material around a torch (helmet shape). Wear it and the lamp lights your way.\n\n" +
      "Brightness: Leather 10, Copper/Chainmail 11, Iron & Amethyst 12, Gold 13, Diamond 14, Netherite & Glowstone 15.\n\n" +
      "Quickly tap SNEAK twice to switch the lamp on or off (holding sneak won't).\n\nPerks: Gold gives Haste I. Netherite blocks Darkness.",
  ],
  [
    "Upgrade Modules",
    "Hold a module and USE it while wearing a helmet to install it. The Module Wrench takes the last one out.\n\n" +
      "Slots: Leather 1, Copper/Chainmail/Iron/Amethyst/Glowstone 2, Gold/Diamond 3, Netherite 4.\n\n" +
      "Beam Lens - light where you look\nOre Scanner - points to the best ore\nNight Optics - Night Vision in the dark\n" +
      "Wide Lens - extra light around you\nSelf-Repair Cell - slowly repairs\nAuto-Lamp - on in the dark, off in daylight\n" +
      "Lumen Booster - +2 lamp brightness",
  ],
  [
    "Lights Everywhere",
    "Torches, lanterns, glowstone, froglights, lava buckets and many more light up the area when held in either hand " +
      "or dropped on the ground. Lamps, lanterns and glowstone even work under water - flames don't.",
  ],
  [
    "Flares, Markers & Bombs",
    "Miner's Flare - 2 min of bright light.\nSoul Flare - blue, 5 min.\nSignal Flare - smoke column and sky bursts so friends can find you.\n" +
      "Glow Bomb - throw it to light up an area for 30 s.\nPath Markers - 6 colours, stick to floors, walls and ceilings.",
  ],
  [
    "Cave Glowbugs",
    "Small glowing bugs live deep in dark caves. They light up the tunnels around them and flee from players. " +
      "They drop Glow Essence, used for the Lumen Booster module and a cheaper Glow Bomb recipe.",
  ],
];

function bar(fraction, width = 20) {
  const n = Math.round(Math.max(0, Math.min(1, fraction)) * width);
  return "§a" + "|".repeat(n) + "§8" + "|".repeat(width - n) + "§r";
}

async function showGuide(player, page = 0) {
  const [title, text] = GUIDE[page];
  const form = new ActionFormData().title(`Guide: ${title}`).body(text);
  const hasPrev = page > 0;
  const hasNext = page < GUIDE.length - 1;
  if (hasPrev) form.button("< Previous");
  if (hasNext) form.button("Next >");
  form.button("Back to menu");
  const res = await form.show(player);
  if (res.canceled || res.selection === undefined) return;
  let i = res.selection;
  if (hasPrev && i === 0) return showGuide(player, page - 1);
  if (hasPrev) i--;
  if (hasNext && i === 0) return showGuide(player, page + 1);
  return showMain(player);
}

export function helmetReport(helmet) {
  if (!helmet) return "You are not wearing a miner helmet.\n\nCraft one from 5 helmet materials around a torch.";
  const info = HELMETS[helmet.typeId] ?? { light: 14, slots: 0 };
  const name = helmet.typeId
    .replace("ryzen:", "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const dur = helmet.getComponent("durability");
  const left = dur ? 1 - dur.damage / dur.maxDurability : 1;
  const mods = activeModules(helmet);
  const boost = mods.includes("boost") ? 2 : 0;
  const lines = [
    `§l${name}§r`,
    `Lamp brightness: §e${Math.min(15, info.light + boost)}§r${boost ? " (+2 Lumen Booster)" : ""}`,
    dur ? `Durability: ${bar(left)} ${dur.maxDurability - dur.damage}/${dur.maxDurability}` : "",
    info.perk ? `Perk: §6${info.perk === "haste" ? "Haste I" : "Darkness immunity"}§r` : "",
    "",
    `Module slots: ${getModules(helmet).length}/${slotsOf(helmet)}`,
    ...builtinOf(helmet).map((k) => `§5• ${MODULE_BY_KEY[k].name} (built in)§r`),
    ...getModules(helmet).map((k) => `${MODULE_BY_KEY[k].color}• ${MODULE_BY_KEY[k].name}§r`),
  ];
  return lines.filter((l) => l !== "").join("\n");
}

async function showHelmet(player) {
  const res = await new ActionFormData()
    .title("My Helmet")
    .body(helmetReport(getHelmet(player)))
    .button(getSettings(player).lamp ? "Switch lamp OFF" : "Switch lamp ON")
    .button("Back to menu")
    .show(player);
  if (res.canceled) return;
  if (res.selection === 0) {
    toggleLamp(player);
    return showHelmet(player);
  }
  return showMain(player);
}

async function showSettings(player) {
  const s = getSettings(player);
  const keys = Object.keys(DEFAULTS);
  const form = new ModalFormData().title("Settings");
  for (const k of keys) form.toggle(SETTING_LABELS[k] ?? k, { defaultValue: !!s[k] });
  const res = await form.show(player);
  if (res.canceled || !res.formValues) return showMain(player);
  keys.forEach((k, i) => setSetting(player, k, !!res.formValues[i]));
  player.onScreenDisplay.setActionBar("§aSettings saved");
  return showMain(player);
}

export function statsReport(stats) {
  const ores = Object.entries(stats.ores)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `  ${k}: §e${v}§r`);
  return [
    `Blocks mined: §e${stats.mined}§r (with a helmet: §e${stats.minedWithHelmet}§r)`,
    `Ores mined:${ores.length ? "" : " §7none yet§r"}`,
    ...ores,
    `Flares placed: §e${stats.flares}§r`,
    `Glow Bombs thrown: §e${stats.bombs}§r`,
    `Modules installed: §e${stats.modules}§r`,
    `Cave Glowbugs caught: §e${stats.glowbugs}§r`,
  ].join("\n");
}

async function showStats(player) {
  const l = lightStats();
  const res = await new ActionFormData()
    .title("Mining Stats")
    .body(statsReport(getStats(player)) + `\n\n§7Active lights in the world: ${l.lights}`)
    .button("Back to menu")
    .show(player);
  if (!res.canceled) return showMain(player);
}

export async function showMain(player) {
  const res = await new ActionFormData()
    .title("Miner's Handbook")
    .body("Everything about your miner helmet, lights and gear.")
    .button("Guide", "textures/items/book_written")
    .button("My Helmet", "textures/items/iron_miner_helmet")
    .button("Settings", "textures/ui/settings_glyph_color_2x")
    .button("Mining Stats", "textures/items/diamond")
    .show(player);
  if (res.canceled) return;
  switch (res.selection) {
    case 0:
      return showGuide(player);
    case 1:
      return showHelmet(player);
    case 2:
      return showSettings(player);
    case 3:
      return showStats(player);
  }
}

function open(player) {
  showMain(player).catch(() => {
    // the form could not be shown (e.g. chat open) - nothing to do
  });
}

const PROP_GOT_BOOK = "ryzen:got_handbook";

/** Every player gets one Handbook the first time they join a world with the add-on. */
function giftHandbook(player) {
  if (player.getDynamicProperty(PROP_GOT_BOOK) === true) return;
  player.setDynamicProperty(PROP_GOT_BOOK, true);
  const left = player.getComponent("inventory")?.container?.addItem(new ItemStack(HANDBOOK_ID, 1));
  if (left) player.dimension.spawnItem(left, player.location);
  player.sendMessage(
    "§6[Miner Helmets]§r You received a §eMiner's Handbook§r - use it for the guide, settings and stats.",
  );
}

export function initHandbook() {
  world.afterEvents.playerSpawn.subscribe((event) => {
    if (!event.initialSpawn) return;
    const player = event.player;
    system.runTimeout(() => {
      try {
        giftHandbook(player);
      } catch {
        // ignore
      }
    }, 40);
  });
  world.afterEvents.itemUse.subscribe((event) => {
    if (event.itemStack?.typeId === HANDBOOK_ID && event.source.typeId === "minecraft:player") open(event.source);
  });
  system.afterEvents.scriptEventReceive.subscribe((event) => {
    const player = event.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;
    const p = /** @type {any} */ (player);
    if (event.id === "ryzen:handbook") system.runTimeout(() => open(p), 10);
    else if (event.id === "ryzen:lamp") toggleLamp(p);
    else if (event.id === "ryzen:stats") p.sendMessage("§6[Miner Helmets] Your stats§r\n" + statsReport(getStats(p)));
  });
}
