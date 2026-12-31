import { getArtwork } from "./data";
import { imageUrl } from "./picture";

/** A picture among the words of a page. `size`: its own width and height, so that the page does not jump while it loads. */
export type Pic = { /** The painting it shows, which it then links to. */ id?: string; /** A file in the image store, or under /public when it starts with a slash. Otherwise the painting itself. */ file?: string; alt: string; /** Title and year for a painting, or a few words for a photograph. */ caption?: string; size: [number, number]; kind?: string; sizes?: string };

const at = (file: string, w: number) => (!file.startsWith("/") ? imageUrl(file, w) : import.meta.env.DEV ? file : `/.netlify/images?url=${encodeURIComponent(file)}&w=${w}&q=82`);

export function figure({ id, file, alt, caption, size, kind = "whole", sizes = "(min-width: 800px) 720px, 100vw" }: Pic) {
  const a = id ? getArtwork(id) : undefined;
  if (id && !a) throw new Error(`No painting called ${id}`);
  const path = file ?? a!.images.large, widths = [640, 1200, 2000].filter((w, i) => !i || w < size[0] * 1.3), href = a && `/artworks/${a.id}`;
  const link = (s: string) => (href ? `<a href="${href}">${s}</a>` : s);
  const img = `<img src="${at(path, 1200)}"${import.meta.env.DEV ? "" : ` srcset="${widths.map((w) => `${at(path, w)} ${w}w`).join(", ")}" sizes="${sizes}"`} width="${size[0]}" height="${size[1]}" alt="${alt}" loading="lazy" />`;
  return `<figure class="${kind}">${link(img)}${caption ? `<figcaption>${link(caption)}</figcaption>` : ""}</figure>`;
}

/** Put pictures where a page's text has <!-- picture: name -->. */
export const withPictures = (text: string, pictures: Record<string, string>) => text.replace(/<!-- picture: (\w+) -->/g, (_, name: string) => { if (!pictures[name]) throw new Error(`No picture called ${name}`); return pictures[name]; });
