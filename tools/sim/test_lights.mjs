import { blocks, system } from "@minecraft/server";
import { request, flush, stats } from "./lights.js";
const at = (x, y, z) => blocks.get(`${x}|${y}|${z}`)?.typeId ?? "minecraft:air";
let ok = 0, bad = 0;
const check = (name, cond) => { (cond ? ok++ : bad++); console.log((cond ? "PASS " : "FAIL ") + name); };
const tick = (n = 2) => { system.currentTick += n; };
const D = "minecraft:overworld";

// 1. helmet lamp places a light at the head
request("p:1:helmet", D, [{ x: 0.5, y: 65.6, z: 0.5 }, { x: 0.5, y: 64.2, z: 0.5 }], 12); flush();
check("light placed at head", at(0, 65, 0) === "ryzen:helmet_light_12");
// 2. moving removes the old light
tick(); request("p:1:helmet", D, [{ x: 1.5, y: 65.6, z: 0.5 }], 12); flush();
check("old light removed after move", at(0, 65, 0) === "minecraft:air");
check("new light placed", at(1, 65, 0) === "ryzen:helmet_light_12");
// 3. torch in hand at same spot -> brightest wins
tick(); request("p:1:helmet", D, [{ x: 1.5, y: 65.6, z: 0.5 }], 12); request("p:1:hand", D, [{ x: 1.5, y: 65.6, z: 0.5 }], 14); flush();
check("brightest source wins (14 = legacy id)", at(1, 65, 0) === "ryzen:helmet_light");
// 4. never replaces a real block; falls back to feet
blocks.set("5|65|5", { typeId: "minecraft:stone", states: {} });
tick(); request("p:1:helmet", D, [{ x: 5, y: 65, z: 5 }, { x: 5, y: 64, z: 5 }], 12); request("p:1:hand", D, [], 1); flush();
check("stone untouched", at(5, 65, 5) === "minecraft:stone");
check("falls back to feet", at(5, 64, 5) === "ryzen:helmet_light_12");
check("previous spot cleared", at(1, 65, 0) === "minecraft:air");
// 5. under water: vanilla light block + waterlogged; dry torch gives no light
blocks.set("9|40|9", { typeId: "minecraft:water", states: { liquid_depth: 0 } });
tick(); request("p:1:helmet", D, [{ x: 9, y: 40, z: 9 }], 13); flush();
check("underwater light placed", at(9, 40, 9) === "minecraft:light_block_13" && blocks.get("9|40|9").waterlogged);
tick(); flush(); tick(); flush(); tick(); flush(); // request expires
check("water restored after lamp leaves", at(9, 40, 9) === "minecraft:water");
check("feet light expired too", at(5, 64, 5) === "minecraft:air");
blocks.set("9|41|9", { typeId: "minecraft:water", states: { liquid_depth: 0 } });
tick(); request("p:1:hand", D, [{ x: 9, y: 41, z: 9 }], 14, { wet: false }); flush();
check("torch gives no light under water", at(9, 41, 9) === "minecraft:water");
// 6. flowing water is never touched (would create a source block)
blocks.set("9|42|9", { typeId: "minecraft:water", states: { liquid_depth: 3 } });
tick(); request("p:1:helmet", D, [{ x: 9, y: 42, z: 9 }], 13); flush();
check("flowing water untouched", blocks.get("9|42|9").states.liquid_depth === 3 && at(9, 42, 9) === "minecraft:water");
// 7. unloaded chunk -> orphan, cleaned later
tick(); request("p:1:helmet", D, [{ x: 3, y: 70, z: 3 }], 15); flush();
check("light 15 placed", at(3, 70, 3) === "ryzen:helmet_light_15");
console.log(stats());
console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
