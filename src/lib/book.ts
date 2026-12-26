/**
 * The chapters of The Magician's Castle, in order. The words are in src/content-html/magicians-castle, one file for each;
 * the site's own pages and the book on the lectern in Ouranos both use this list.
 */
export const CHAPTERS: [slug: string, title: string][] = [
  ["introduction", "Introduction"], ["the-ground-of-being", "The Ground of Being"], ["the-castle", "The Castle"], ["the-theatre", "The Theatre"], ["cathedrals", "Cathedrals"], ["navigation", "Navigation"],
  ["active-imagination", "Active Imagination"], ["navigation-principles", "Navigation Principles"], ["fertile-domains", "Fertile Domains"], ["apocalypse", "Apocalypse"], ["black-hole", "Black Hole"], ["the-tenth-hierarchy", "The Tenth Hierarchy"],
];
export const chapterUrl = (slug: string) => `/magicians-castle/${slug}`;
/** Where the printed book can be bought: an address and what the link says. While this is null no link is shown, here or on Ouranos. */
export const PRINTED: { href: string; label: string } | null = null as { href: string; label: string } | null;
