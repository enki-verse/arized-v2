/*
 * A test for phones that crash: `?nopictures` loads the gallery with no pictures at all (surfaces, paintings, baked light and the
 * large drawn ones), and `?nopaintings` leaves out only the paintings. The same draft can then be walked with and without them.
 */
import * as THREE from "three";

const ask = typeof location === "undefined" ? new URLSearchParams() : new URLSearchParams(location.search);
export const BARE = ask.has("nopictures");
export const NO_PAINTINGS = BARE || ask.has("nopaintings");

/** Each surface picture's average colour (the clouds and the castle, which are mostly sky, are left out), so that the land keeps its tones. */
const AVERAGE: Record<string, number[]> = {"clay_roof_tiles_02_col":[146,80,43],"clay_roof_tiles_02_rgh":[234],"cliff_side_col":[124,83,49],"cliff_side_rgh":[220],"earth_col":[146,111,76],"marble_01_col":[177,157,122],"marble_01_rgh":[129],"needles_col":[130,95,59],"old_planks_02_col":[97,85,71],"pine_bark_col":[102,83,64],"rope_col":[135,117,90],"scan-blossom-bark_col":[69,54,35],"scan-fern_col":[86,98,42],"scan-fig-bark_col":[89,83,72],"scan-laurel_col":[59,55,42],"scan-log_col":[101,82,57],"scan-olive-bark_col":[87,81,66],"scan-olive-leaves_col":[24,26,9],"scan-olive-twigs_col":[112,102,91],"scan-pot_col":[165,106,73],"scan-r0_col":[113,93,74],"scan-r1_col":[165,140,108],"scan-r2_col":[104,80,57],"scan-stump_col":[94,79,55],"turf_col":[90,103,40],"white_plaster_02_col":[142,135,122],"white_plaster_02_rgh":[232],"cumulus-a1":[100,102,108,0],"cumulus-a2":[87,83,87,0],"cumulus-b1":[112,108,116,0],"cumulus-b2":[106,106,111,0],"cumulus-c1":[134,126,135,0],"cumulus-c2":[93,88,92,0],"cumulus-d1":[113,100,106,0],"cumulus-d2":[136,116,124,0],"cumulus-e1":[111,92,98,0],"cumulus-e2":[110,93,98,0],"floating-castle":[125,105,90,0]};

/** One pixel: the picture's average colour, a flat normal, the even light that stands in for baked light, or a painting's tone. */
export function blank(url = ""): THREE.Texture {
  const name = url.split("?")[0].split("/").pop()!.replace(/\.(webp|astcz)$/, "").replace(/-s$/, ""), avg = AVERAGE[name];
  const px = /_nrm/.test(url) ? [128, 128, 255, 255] : /\/light\//.test(url) ? [118, 122, 130, 255]
    : avg ? (avg.length === 1 ? [avg[0], avg[0], avg[0], 255] : avg.length === 3 ? [...avg, 255] : avg) : [150, 140, 125, 255];
  const t = new THREE.DataTexture(new Uint8Array(px), 1, 1);
  t.needsUpdate = true;
  return t;
}

if (BARE) {
  // every picture file is left unfetched
  THREE.TextureLoader.prototype.load = function (url: string, onLoad?: (t: THREE.Texture) => void) {
    const t = blank(url);
    setTimeout(() => onLoad?.(t));
    return t;
  } as typeof THREE.TextureLoader.prototype.load;
  // a picture drawn in the page goes to the graphics chip as a blurred 16-pixel copy, so its shape and colour stay but its weight goes
  Object.defineProperty(THREE.CanvasTexture.prototype, "needsUpdate", {
    configurable: true,
    set(this: THREE.CanvasTexture, v: boolean) {
      if (v !== true) return;
      const c = this.source.data as HTMLCanvasElement | undefined;
      if (c && c.width > 64) {
        const s = document.createElement("canvas"); s.width = s.height = 16;
        s.getContext("2d")!.drawImage(c, 0, 0, 16, 16); this.source.data = s;
      }
      this.version++; this.source.needsUpdate = true;
    },
  });
}
