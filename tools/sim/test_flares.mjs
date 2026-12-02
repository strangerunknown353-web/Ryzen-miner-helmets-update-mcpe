import { blocks, emit, intervals, makeBlock, sounds, system } from "@minecraft/server";
import { initFlares, FLARE_TYPES } from "./flares.js";
import { glowSpots } from "./throwables.js";
import { request, flush } from "./lights.js";
let ok = 0, bad = 0;
const check = (name, cond) => { (cond ? ok++ : bad++); console.log((cond ? "PASS " : "FAIL ") + name); };
const at = (x, y, z) => blocks.get(`${x}|${y}|${z}`)?.typeId ?? "minecraft:air";
const runTicks = (n) => { for (let t = 0; t < n; t++) { system.currentTick++; for (const i of intervals) if (system.currentTick % i.ticks === 0) i.fn(); } };

initFlares();
for (const [id, pos] of [["ryzen:miner_flare", { x: 0, y: 64, z: 0 }], ["ryzen:soul_flare", { x: 2, y: 64, z: 0 }], ["ryzen:signal_flare", { x: 4, y: 64, z: 0 }]]) {
  blocks.set(`${pos.x}|${pos.y}|${pos.z}`, { typeId: id, states: {} });
  emit("playerPlaceBlock", { block: makeBlock(pos) });
}
check("ignite sound per flare", sounds.filter((s) => s === "ryzen.flare_ignite").length === 3);
runTicks(FLARE_TYPES["ryzen:signal_flare"].lifetime + 10);
check("signal flare burnt out after 1 min", at(4, 64, 0) === "minecraft:air");
check("signal bursts happened", sounds.includes("ryzen.signal_burst"));
check("miner flare still burning", at(0, 64, 0) === "ryzen:miner_flare");
runTicks(FLARE_TYPES["ryzen:miner_flare"].lifetime);
check("miner flare burnt out after 2 min", at(0, 64, 0) === "minecraft:air");
check("soul flare still burning (5 min)", at(2, 64, 0) === "ryzen:soul_flare");
blocks.set("2|64|0", { typeId: "minecraft:air", states: {} }); // player mines it
runTicks(10);
check("mined flare is forgotten (no error)", at(2, 64, 0) === "minecraft:air");

// glow bomb light pattern through the real light manager
const spots = glowSpots({ x: 10.5, y: 70, z: 10.5 });
check("glow bomb makes 9 lights", spots.length === 9 && spots[0].level === 15);
spots.forEach((s, i) => request(`b:1:${i}`, "minecraft:overworld", s.candidates, s.level, { ttl: 600 }));
flush();
check("bomb centre light placed", at(10, 70, 10) === "ryzen:helmet_light_15");
check("bomb ring light placed", at(14, 70, 10) === "ryzen:helmet_light_12");

console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
