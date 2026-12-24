/*
 * The catalogue as it was before anything from the desk, cleaned on the way in:
 * - the same painting entered twice (same id) is merged, keeping the first entry and the union of its exhibitions;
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
export const original: Catalogue = { works: [...seen.values()], shows: documentation.exhibitions as unknown as Exhibition[], sale: artworks.sale };
