/** The site's pages in the order of the menu. The menu, and the previous and next at the foot of each page, are both made from this. */
export type Page = { href: string; label: string; tag?: string; /** Pages that aren't in the menu light up the link they are reached from. */ also?: string; /** Not a step in the walk through the pages: the 3D gallery takes a while to load. */ aside?: boolean };

export const MENU: { heading?: string; links: Page[] }[] = [
  { heading: "See", links: [
    { href: "/artworks", label: "Artworks" },
    { href: "/gallery", label: "Walk Ouranos", tag: "3D", aside: true },
    { href: "/exhibitions", label: "Exhibitions", also: "/auction" },
  ] },
  { heading: "Explore", links: [
    { href: "/about", label: "About", also: "/cv" },
    { href: "/process", label: "In the Studio" },
    { href: "/philosophy", label: "Philosophy" },
  ] },
  { links: [{ href: "/contact", label: "Contact" }] },
];

const steps = MENU.flatMap((g) => g.links).filter((p) => !p.aside);

/** The pages before and after this one: home comes before the first, and the last leads round to the first. Nothing for a page that is not in the menu. */
export function around(path: string): { prev: Page; next: Page } | null {
  const i = steps.findIndex((p) => p.href === path);
  return i < 0 ? null : { prev: steps[i - 1] ?? { href: "/", label: "Home" }, next: steps[i + 1] ?? steps[0] };
}
