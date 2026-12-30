/*
 * A phone builds the second land only once somebody crosses over, behind a loading screen, and much of that wait used to be the files on
 * their way. So as a visitor comes near a bridge, or opens the map, they are fetched into the browser's own store: read and thrown away,
 * so that no memory is held. `tools/phone.mjs` fails when a file is missing here.
 */
import { asset } from "../../lib/asset";
import { PACKED } from "./packed";

const models = ["scan-willow", "scan-blossom", "scan-cedar", "scan-figures", "scan-fern", "scan-deadwood", ...["benches", "wings", "house", "library", "study", "garden", "cloister", "theatre", "studio", "glasshouse", "courtyard"].map((n) => `baked-${n}`)];
const light = ["benches", "house", "wings", "library", "garden", "study", "cloister", "theatre", "studio", "glasshouse", "courtyard"];
const tex = ["scan-blossom-bark", "scan-fern", "scan-log", "scan-stump"].flatMap((n) => [`${n}_col`, `${n}_nrm`]).filter((n) => n !== "scan-fern_nrm");
/** In the order in which they are wanted over there. */
const FILES = [...models.map((n) => `/models/${n}.glbz`), ...(PACKED ? [...tex.map((n) => `/tex/${n}.astcz`), ...light.map((n) => `/light/${n}.astcz`)] : []), "/models/floating-castle.webp"];

let begun = false;
/** Two at a time and behind everything else; not for somebody who saves data. */
export function fetchAhead() {
  if (begun || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return; begun = true;
  const left = [...FILES];
  const lane = async () => { for (let f; (f = left.shift()); ) { try { const r = (await fetch(asset(f), { priority: "low" })).body?.getReader(); while (r && !(await r.read()).done); } catch { /* it will be asked for again over there */ } } };
  void lane(); void lane();
}
