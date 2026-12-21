# arized-v2

The rebuild of [arized.art](https://arized.art): a classic website first, with the Enkiverse worlds (3D gallery, games, accounts) to be built on top.

- **Framework:** [Astro](https://astro.build), static output, deployed by Netlify.
- **Data:** `src/data/artworks.json` and `src/data/documentation.json` are copied from the original `arized-website` repo. `src/lib/data.ts` cleans them (merges duplicate ids, marks auction sales as sold).
- **Images:** still stored in `enki-verse/arized-website` and served through Netlify Image CDN (`/.netlify/images`), so this repo stays small. Change `IMAGE_ORIGIN` in `src/lib/data.ts` when they move to storage.
- **Forms:** `newsletter` (footer) and `contact` are Netlify Forms. Submissions show in Netlify under Forms. Turn on form detection for the project.
- **Old URLs:** redirected in `netlify.toml`.

## Develop

```sh
npm install
npm run dev      # images load straight from GitHub in dev
npm run build
```

## Pages

`/`, `/artworks`, `/artworks/<id>` (one per work), `/exhibitions`, `/exhibitions/<id>`, `/worlds`, `/philosophy`, `/process`, `/about`, `/artist`, `/cv`, `/contact`, `/auction` (Imagined Worlds archive), `/magicians-castle/` (static export).

Text pages are kept as HTML fragments in `src/content-html/`, extracted from the original site.
