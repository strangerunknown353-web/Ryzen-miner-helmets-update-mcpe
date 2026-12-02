import { sneakDoubleTap } from "./helmets.js";
let ok = 0, bad = 0;
const check = (n, c) => { (c ? ok++ : bad++); console.log((c ? "PASS " : "FAIL ") + n); };
const fresh = () => ({ wasSneaking: false, pressTick: -100, lastTapTick: -100 });
// play a list of [tick, sneaking] samples, return ticks where the toggle fired
const play = (samples) => { const s = fresh(); return samples.filter(([t, v]) => sneakDoubleTap(s, v, t)).map(([t]) => t); };

check("two quick taps toggle once", play([[0, true], [2, false], [4, true], [6, false]]).join() === "6");
check("holding sneak (crouch-walking) never toggles", play([[0, true], [40, false], [42, true], [80, false]]).length === 0);
check("long crouch then one tap doesn't toggle", play([[0, true], [30, false], [32, true], [34, false]]).length === 0);
check("taps too far apart don't toggle", play([[0, true], [2, false], [30, true], [32, false]]).length === 0);
check("four quick taps toggle twice", play([[0, true], [2, false], [4, true], [6, false], [8, true], [10, false], [12, true], [14, false]]).join() === "6,14");
console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
