import { artworksSorted, parseSize, status } from "./data";
import { planHang } from "./hang";

/** Works that can hang in Ouranos: anything with a known size and a picture. They hang at true scale. */
export const sized = artworksSorted
  .map((a) => ({ a, size: parseSize(a.dimensions)! }))
  .filter((x) => x.size && x.size.w > 0 && x.size.h > 0 && x.a.images?.medium);
export const plan = planHang(sized.map((x) => ({ id: x.a.id, w: x.size.w, h: x.size.h, year: Number(x.a.year), status: status(x.a) })));
/** Every work that hangs there now. */
export const hanging = new Set([...plan.rotunda, plan.chapel, ...plan.halls.flatMap((h) => [h.end, ...h.ahead, ...h.behind, ...h.walls.flatMap((w) => w.set)])].map((x) => x.id));
