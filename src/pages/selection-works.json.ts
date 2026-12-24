import { artImage, artworks, formatMoney, onSale, sale, salePrice, status, statusLabel } from "../lib/data";

/** What the selection page needs to show any painting. */
export const GET = () => Response.json(Object.fromEntries(artworks.map((a) => [a.id, {
  title: a.title,
  details: [a.year, a.medium, a.dimensions].filter(Boolean).join(" · "),
  price: status(a) !== "available" ? statusLabel[status(a)] : !a.price ? "Price on request"
    : onSale(a) ? `${formatMoney(salePrice(a)!)} (${sale.percentOff}% off ${formatMoney(a.price)})` : formatMoney(a.price),
  image: artImage(a, 1600),
}])));
