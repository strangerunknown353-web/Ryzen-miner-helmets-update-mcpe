import { ItemStack } from "@minecraft/server";
import { planInstall, writeModules, getModules, findBestOre, slotsOf, activeModules } from "./modules.js";
let ok = 0, bad = 0;
const check = (name, cond) => { (cond ? ok++ : bad++); console.log((cond ? "PASS " : "FAIL ") + name); };

const leather = new ItemStack("ryzen:leather_miner_helmet");
const nether = new ItemStack("ryzen:netherite_miner_helmet");
check("leather has 1 slot, netherite 4", slotsOf(leather) === 1 && slotsOf(nether) === 4);

let plan = planInstall(leather, "ryzen:module_beam_lens");
check("can install beam on leather", plan.ok && plan.keys.join() === "beam");
writeModules(leather, plan.keys);
check("module saved on the item", getModules(leather).join() === "beam");
check("lore lists the module", leather.getLore()[0].includes("1/1") && leather.getLore()[1].includes("Beam Lens"));
plan = planInstall(leather, "ryzen:module_ore_scanner");
check("leather full -> refused", !plan.ok && plan.reason.includes("No free"));
plan = planInstall(nether, "ryzen:module_ore_scanner");
writeModules(nether, plan.keys);
plan = planInstall(nether, "ryzen:module_ore_scanner");
check("duplicate refused", !plan.ok && plan.reason.includes("already"));
check("no helmet refused", !planInstall(undefined, "ryzen:module_beam_lens").ok);
check("non-module refused", !planInstall(nether, "minecraft:stick").ok);
writeModules(nether, []);
check("empty helmet lore shows slots", nether.getLore()[0].includes("Module slots: 4"));
nether.setDynamicProperty("ryzen:modules", "beam,bogus,night");
check("unknown keys ignored", getModules(nether).join() === "beam,night");

// ore scanner: diamond beats closer iron; closer of two diamonds wins
const world = new Map([["2|0|0", "minecraft:iron_ore"], ["0|-4|0", "minecraft:deepslate_diamond_ore"], ["5|0|0", "minecraft:diamond_ore"]]);
const best = findBestOre((x, y, z) => world.get(`${x}|${y}|${z}`), { x: 0, y: 0, z: 0 }, 6);
check("most valuable ore wins, then closest", best && best.info.label === "Diamond" && best.dy === -4);
check("nothing found -> undefined", findBestOre(() => "minecraft:stone", { x: 0, y: 0, z: 0 }, 2) === undefined);

// built-in modules (v3 helmets)
const ame = new ItemStack("ryzen:amethyst_miner_helmet");
check("amethyst has scanner built in", activeModules(ame).join() === "scanner");
check("can't install a built-in module", !planInstall(ame, "ryzen:module_ore_scanner").ok);
const p2 = planInstall(ame, "ryzen:module_beam_lens");
writeModules(ame, p2.keys);
check("built-in + installed both active", activeModules(ame).join() === "scanner,beam");
check("lore mentions built-in", ame.getLore()[0].includes("Built-in: Ore Scanner"));

console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
