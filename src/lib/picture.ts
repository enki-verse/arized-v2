/**
 * Most images still live in the original arized-website repo. They are served
 * through Netlify's Image CDN, which resizes and converts them on the fly,
 * so this repo stays small. Pictures added from the desk start with /pictures/,
 * and the few kept in this repo with /paintings/ (public/paintings).
 */
export const IMAGE_ORIGIN =
  "https://raw.githubusercontent.com/enki-verse/arized-website/main/";

/** Where the picture itself is kept. */
export const source = (path: string) => (path.startsWith("/") ? path : IMAGE_ORIGIN + path.split("/").map(encodeURIComponent).join("/"));
export function imageUrl(path: string, width?: number) {
  const src = source(path);
  if (import.meta.env.DEV || !width) return src;
  return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}&q=80`;
}

/** "230 x 140 cm" → { w: 230, h: 140 } (width × height, in cm). */
export function parseSize(dimensions: string) {
  const m = String(dimensions || "").match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}
