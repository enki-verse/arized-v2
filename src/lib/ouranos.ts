import { artworksSorted, formatMoney, hangNow, imageUrl, onSale, parseSize, salePrice, status } from "./data";
import { planHang } from "./hang";
import { all, complete, tidyPlan, type PlanIds } from "../../netlify/shared/hang";

/** Works that can hang in Ouranos: anything with a known size and a picture. They hang at true scale. */
export const sized = artworksSorted
  .map((a) => ({ a, size: parseSize(a.dimensions)! }))
  .filter((x) => x.size && x.size.w > 0 && x.size.h > 0 && x.a.images?.medium);
const first = planHang(sized.map((x) => ({ id: x.a.id, w: x.size.w, h: x.size.h, year: Number(x.a.year), status: status(x.a) })));
const id = (x: { id: string } | null | undefined) => x?.id ?? null;
/** The hang the site works out by itself (lib/hang.ts), which shows until Ari opens an exhibition of their own from the desk. */
export const firstPlan: PlanIds = {
  rotunda: first.rotunda.map(id), chapel: id(first.chapel),
  halls: first.halls.map((h) => ({ ahead: h.ahead.map(id), behind: h.behind.map(id), walls: h.walls.map((w) => ({ ...w, set: w.set.map((x) => x.id) })) })),
  library: first.library.map((w) => ({ ...w, set: w.set.map((x) => x.id) })), house: first.house.map(id), open: first.open.map(id),
};
export const missed = first.missed;
export const plan = hangNow ? complete(tidyPlan(hangNow.plan), (x) => { const s = sized.find((y) => y.a.id === x)?.size; return s && { w: s.w / 100, h: s.h / 100 }; }) : firstPlan;

/** What the 3D gallery needs to know about a painting. */
export const packs = Object.fromEntries(sized.map(({ a, size }) => {
  const st = status(a), [phone, computer] = Math.max(size.w, size.h) <= 52 ? [384, 640] : [768, 1024];
  return [a.id, {
    id: a.id, title: a.title, year: String(a.year), dims: a.dimensions, medium: a.medium, w: size.w / 100, h: size.h / 100,
    img: [imageUrl(a.images.medium, phone), imageUrl(a.images.medium, computer)], // phone, computer
    glance: [imageUrl(a.images.medium, 192), imageUrl(a.images.medium, 320)], // for a wall seen from the next room
    full: [imageUrl(a.images.large, 2048), imageUrl(a.images.large, 3000)], // phone, computer
    status: st, price: st === "available" && a.price ? formatMoney(onSale(a) ? salePrice(a)! : a.price) : null,
  }];
}));
/** Every work that hangs there now. */
export const hanging = new Set(all(plan).filter((x) => packs[x]));
