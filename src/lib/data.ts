import { original } from "../../netlify/shared/catalogue";
import auctionResults from "../data/auction-results.json";
import auctionSnapshot from "../data/auction-preview.json";
import { lay, noEdits, stateOf, type Artwork, type Edits, type WorkState } from "../../netlify/shared/site";
import { imageUrl } from "./picture";
import type { Kept } from "../../netlify/shared/hang";

export { auctionResults };
export { IMAGE_ORIGIN, imageUrl, parseSize } from "./picture";
export const auctionPaintings = auctionSnapshot.paintings as {
  id: string; title: string; year: number; medium: string; widthCm: number; heightCm: number;
}[];

export type { Artwork, Exhibition } from "../../netlify/shared/site";
/** What was published from the desk, left here by plugins/desk before the build. Not there on other machines. */
const desk = Object.values(import.meta.glob<{ published: number; edits: Edits | null; hang: Kept | null }>("../data/desk.json", { eager: true, import: "default" }))[0];
export const published = desk?.published ?? 0, hangNow = desk?.hang ?? null;

/** The catalogue before anything from the desk is laid over it. */
export { original };
const now = lay(original, desk?.edits ?? noEdits());
/** A description without a single letter, such as a full stop typed to get past a form, counts as none. */
export const artworks = now.works.map((w) => (w.description && !/\p{L}/u.test(w.description) ? { ...w, description: "" } : w)), sale = now.sale;
export const exhibitions = now.shows.slice().sort((a, b) => (b.year || 0) - (a.year || 0));

const byId = new Map(artworks.map((a) => [a.id, a]));
export const getArtwork = (id: string) => byId.get(id);

/** Best-quality source for a given display width. */
export function artImage(a: Artwork, width: number) {
  const path = width > 800 ? a.images.large : width > 400 ? a.images.medium : a.images.medium;
  return imageUrl(path, width);
}

export type Status = WorkState;
export const status = stateOf;
export const statusLabel: Record<Status, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  unavailable: "Not available",
};

const money = new Intl.NumberFormat("en-US", { // this pairing writes A$, so overseas visitors see which dollars
  style: "currency",
  currency: "AUD",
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

export function exhibitionsFor(a: Artwork) {
  return exhibitions.filter((e) => e.artworks.includes(a.id));
}

export function artworksIn(e: Exhibition) {
  return e.artworks.map(getArtwork).filter(Boolean) as Artwork[];
}

/** Newest first: by year, then by date added. */
/** The painting that the front page opens onto. */
export const FIRST = "temple";
export const artworksSorted = artworks.slice().sort((a, b) => {
  const y = Number(b.year || 0) - Number(a.year || 0);
  if (y) return y;
  return String(b.dateAdded || "").localeCompare(String(a.dateAdded || ""));
});
