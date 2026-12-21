import artworksFile from "../data/artworks.json";
import documentationFile from "../data/documentation.json";
import auctionResults from "../data/auction-results.json";
import auctionSnapshot from "../data/auction-preview.json";

export { auctionResults };
export const auctionPaintings = auctionSnapshot.paintings as {
  id: string; title: string; year: number; medium: string; widthCm: number; heightCm: number;
}[];

/**
 * Images still live in the original arized-website repo. They are served
 * through Netlify's Image CDN, which resizes and converts them on the fly,
 * so this repo stays small. Swap IMAGE_ORIGIN when images move to storage.
 */
export const IMAGE_ORIGIN =
  "https://raw.githubusercontent.com/enki-verse/arized-website/main/";

export type Artwork = {
  id: string;
  title: string;
  year: number | string;
  medium: string;
  dimensions: string;
  price: number | null;
  available: boolean;
  forSale: boolean;
  excludeFromSale?: boolean;
  featured?: boolean;
  description: string;
  exhibitions: string[];
  images: { thumbnail: string; medium: string; large: string };
  dateAdded?: string;
};

export type Exhibition = {
  id: string;
  name: string;
  description: string;
  year: number;
  location: string | null;
  curator?: string;
  thumbnailImage?: string;
  artworks: string[];
  documentation?: { type: string; filename: string; caption?: string; path: string }[];
  priority?: number;
};

export const sale = artworksFile.sale as { enabled: boolean; percentOff: number };

/**
 * Clean the catalogue on the way in:
 * - the same painting entered twice (same id) is merged, keeping the first entry
 *   and the union of its exhibitions;
 * - works sold at the Imagined Worlds auction are marked sold, since
 *   artworks.json still lists some of them as available.
 */
const soldAtAuction = new Set(auctionResults.sold);
export const artworks: Artwork[] = (() => {
  const seen = new Map<string, Artwork>();
  for (const raw of artworksFile.artworks as unknown as Artwork[]) {
    const prev = seen.get(raw.id);
    if (prev) {
      prev.exhibitions = [...new Set([...prev.exhibitions, ...raw.exhibitions])];
      continue;
    }
    const a = { ...raw, exhibitions: [...(raw.exhibitions || [])] };
    if (soldAtAuction.has(a.id)) {
      a.forSale = false;
      a.available = false;
    }
    seen.set(a.id, a);
  }
  return [...seen.values()];
})();
export const exhibitions = (documentationFile.exhibitions as unknown as Exhibition[])
  .slice()
  .sort((a, b) => (b.year || 0) - (a.year || 0));

const byId = new Map(artworks.map((a) => [a.id, a]));
export const getArtwork = (id: string) => byId.get(id);

export function imageUrl(path: string, width?: number) {
  const remote = IMAGE_ORIGIN + path.split("/").map(encodeURIComponent).join("/");
  if (import.meta.env.DEV || !width) return remote;
  return `/.netlify/images?url=${encodeURIComponent(remote)}&w=${width}&q=80`;
}

/** Best-quality source for a given display width. */
export function artImage(a: Artwork, width: number) {
  const path = width > 800 ? a.images.large : width > 400 ? a.images.medium : a.images.medium;
  return imageUrl(path, width);
}

export type Status = "available" | "sold" | "unavailable";
export function status(a: Artwork): Status {
  if (a.forSale === false) return "sold";
  if (a.available && a.forSale) return "available";
  return "unavailable";
}
export const statusLabel: Record<Status, string> = {
  available: "Available",
  sold: "Sold",
  unavailable: "Not available",
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
export const formatMoney = (n: number) => money.format(n);

export function onSale(a: Artwork) {
  return Boolean(
    sale.enabled && sale.percentOff && a.price && status(a) === "available" && !a.excludeFromSale,
  );
}
export function salePrice(a: Artwork) {
  if (!onSale(a) || !a.price) return null;
  return a.price - Math.round(a.price * (sale.percentOff / 100));
}

/** "230 x 140 cm" → { w: 230, h: 140 } (width × height, in cm). */
export function parseSize(dimensions: string) {
  const m = String(dimensions || "").match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

export function exhibitionsFor(a: Artwork) {
  return exhibitions.filter((e) => e.artworks.includes(a.id));
}

export function artworksIn(e: Exhibition) {
  return e.artworks.map(getArtwork).filter(Boolean) as Artwork[];
}

/** Newest first: by year, then by date added. */
export const artworksSorted = artworks.slice().sort((a, b) => {
  const y = Number(b.year || 0) - Number(a.year || 0);
  if (y) return y;
  return String(b.dateAdded || "").localeCompare(String(a.dateAdded || ""));
});
