import { ItemStack } from "@minecraft/server";
import { responses, shown } from "@minecraft/server-ui";
import { showMain, helmetReport, statsReport } from "./handbook.js";
import { EMPTY_STATS, recordMined } from "./stats.js";
import { getSettings } from "./settings.js";
import { writeModules } from "./modules.js";
let ok = 0, bad = 0;
const check = (name, cond) => { (cond ? ok++ : bad++); console.log((cond ? "PASS " : "FAIL ") + name); };

// stats
const st = EMPTY_STATS();
recordMined(st, "minecraft:stone", true);
recordMined(st, "minecraft:deepslate_diamond_ore", true);
recordMined(st, "minecraft:diamond_ore", false);
check("blocks counted", st.mined === 3 && st.minedWithHelmet === 2);
check("ores grouped by type (deepslate counts too)", st.ores.Diamond === 2);
check("stats page lists ores", statsReport(st).includes("Diamond: §e2"));

// helmet page
check("no helmet message", helmetReport(undefined).includes("not wearing"));
const h = new ItemStack("ryzen:glowstone_miner_helmet");
writeModules(h, ["boost"]);
const rep = helmetReport(h);
check("helmet page: brightness capped at 15 with booster", rep.includes("§e15§r") && rep.includes("+2 Lumen Booster"));
check("helmet page: built-in + installed modules", rep.includes("Wide Lens (built in)") && rep.includes("Lumen Booster"));

// settings flow: main menu -> Settings -> toggle values -> back to main -> close
const props = new Map();
const player = { id: "p1", getDynamicProperty: (k) => props.get(k), setDynamicProperty: (k, v) => props.set(k, v),
  onScreenDisplay: { setActionBar: () => {} }, getComponent: () => undefined };
responses.push({ selection: 2 }, { formValues: [false, true, false, true, false] }, { canceled: true });
await showMain(player);
const s = getSettings(player);
check("settings saved from the form", s.lamp === false && s.handheld === true && s.dropped === false && s.sounds === false);
check("settings persisted on the player", JSON.parse(props.get("ryzen:settings")).lamp === false);
check("menu has 4 buttons", shown[0].items.length === 4);

// guide paging: open guide, Next, Next, Back to menu (page 3 has Prev+Next+Back => index 2), close
responses.push({ selection: 0 }, { selection: 0 }, { selection: 1 }, { selection: 2 }, { canceled: true });
shown.length = 0;
await showMain(player);
check("guide pages navigate", shown[1]._title.includes("Miner Helmets") && shown[2]._title.includes("Upgrade Modules") && shown[3]._title.includes("Lights"));

console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
