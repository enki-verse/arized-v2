/*
 * The catalogue as it was before anything from the desk, cleaned on the way in:
 * - the same painting entered twice (same id) is merged, keeping the first entry and the union of its exhibitions;
 * - a show holds the works listed under it and any painting that names it, and both paintings and photos keep the order Ari gave them;
 * - works sold at the Imagined Worlds auction are marked sold, since artworks.json still lists some of them as available.
 */
import artworks from "../../src/data/artworks.json" with { type: "json" };
import auction from "../../src/data/auction-results.json" with { type: "json" };
import documentation from "../../src/data/documentation.json" with { type: "json" };
import type { Artwork, Catalogue, Exhibition } from "./site.ts";

const sold = new Set<string>(auction.sold), seen = new Map<string, Artwork>();
for (const raw of artworks.artworks as unknown as Artwork[]) {
  const prev = seen.get(raw.id);
  if (prev) prev.exhibitions = [...new Set([...prev.exhibitions, ...raw.exhibitions])];
  else seen.set(raw.id, { ...raw, exhibitions: [...(raw.exhibitions || [])], ...(sold.has(raw.id) && { forSale: false, available: false }) });
}
const works = [...seen.values()];

type Listed = Exhibition & { imageOrder?: { type: string; id: string }[] };
const shows = (documentation.exhibitions as unknown as Listed[]).map(({ imageOrder = [], ...show }): Exhibition => {
  const place = new Map(imageOrder.map((o, i) => [`${o.type}:${o.id}`, i]));
  const inOrder = <T>(list: T[], key: (x: T) => string) => list.slice().sort((a, b) => (place.get(key(a)) ?? Infinity) - (place.get(key(b)) ?? Infinity) || 0);
  const ids = new Set([...show.artworks, ...works.filter((w) => w.exhibitions.includes(show.name)).map((w) => w.id)]);
  return { ...show, artworks: inOrder([...ids], (id) => `artwork:${id}`), documentation: show.documentation && inOrder(show.documentation, (d) => `documentation:${d.filename}`) };
});
export const original: Catalogue = { works, shows, sale: artworks.sale };
